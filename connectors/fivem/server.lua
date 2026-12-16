-- PayGame : récupère les livraisons, les exécute, accuse réception.
local handlers = {}
local acking = {}
local polling, pollStarted = false, 0

local function log(msg)
    print('[PayGame] ' .. msg)
end

--- Commande Lua avec résultat vérifié. fn(args, job) retourne : succès (bool), message (string).
--- Depuis une autre ressource : exports.paygame:RegisterCommand('nom', fn)
local function registerCommand(name, fn)
    handlers[string.lower(name)] = fn
end
exports('RegisterCommand', registerCommand)

local function headers()
    return { ['Authorization'] = 'Bearer ' .. Config.ApiKey, ['Content-Type'] = 'application/json' }
end

-- Mémoire persistante (KVP) des jobs réussis : un ACK perdu ne provoque pas de double livraison.
local function doneLog(id)
    return GetResourceKvpString('done:' .. id)
end

local function markDone(id, message)
    SetResourceKvp('done:' .. id, message)
end

local function ack(id, success, message)
    if acking[id] then return end
    acking[id] = true
    PerformHttpRequest(Config.BaseURL .. '/api/delivery/ack', function(status)
        acking[id] = nil
        if status ~= 200 then log(('ACK refusé (HTTP %s) pour %s'):format(tostring(status), id)) end
    end, 'POST', json.encode({ jobId = id, success = success, log = string.sub(message, 1, 1000) }), headers())
end

local function allowed(command)
    if #Config.AllowedPrefixes == 0 then return true end
    for _, prefix in ipairs(Config.AllowedPrefixes) do
        if string.sub(command, 1, #prefix) == prefix then return true end
    end
    return false
end

local function execute(job)
    local command = (job.command or ''):gsub('^%s+', ''):gsub('%s+$', '')
    if command == '' then return false, 'commande vide' end
    if command:find('[\r\n]') then return false, 'commande sur plusieurs lignes refusée' end
    if not allowed(command) then return false, 'commande hors de AllowedPrefixes' end

    local name, rest = command:match('^(%S+)%s*(.*)$')
    local handler = handlers[string.lower(name)]
    if handler then
        local ok, success, message = pcall(handler, rest, job)
        if not ok then return false, 'erreur Lua : ' .. tostring(success) end
        return success == true, tostring(message or (success and 'ok' or 'échec'))
    end

    ExecuteCommand(command)
    -- La console ne renvoie aucun résultat : "succès" signifie "commande envoyée".
    return true, 'envoyée à la console : ' .. command
end

local function process(job)
    if type(job) ~= 'table' or type(job.id) ~= 'string' or type(job.command) ~= 'string' then return end

    local previous = doneLog(job.id)
    if previous then
        ack(job.id, true, 'déjà exécuté : ' .. previous)
        return
    end

    local ok, success, message = pcall(execute, job)
    if not ok then success, message = false, 'erreur Lua : ' .. tostring(success) end
    if success then markDone(job.id, message) end
    log((success and 'OK ' or 'ÉCHEC ') .. job.id .. ' - ' .. message)
    ack(job.id, success, message)
end

local function onlineIds()
    local ids = {}
    for _, src in ipairs(GetPlayers()) do
        local license = GetPlayerIdentifierByType(src, 'license')
        if license then ids[#ids + 1] = license end
    end
    return table.concat(ids, ',')
end

local function poll()
    if polling and os.time() - pollStarted < 60 then return end
    polling, pollStarted = true, os.time()

    local url = Config.BaseURL .. '/api/delivery/queue?limit=' .. Config.Limit
    local online = onlineIds()
    if online ~= '' then url = url .. '&online=' .. online end

    PerformHttpRequest(url, function(status, body)
        polling = false
        if status ~= 200 then
            log(('File indisponible (HTTP %s)%s'):format(tostring(status), status == 401 and ' : vérifiez la clé API' or ''))
            return
        end
        local ok, data = pcall(json.decode, body or '')
        if not ok or type(data) ~= 'table' or type(data.jobs) ~= 'table' then
            log('Réponse illisible de la boutique')
            return
        end
        for _, job in ipairs(data.jobs) do process(job) end
    end, 'GET', '', headers())
end

if Config.ApiKey == '' then
    log('Non configuré : ajoutez set paygame_api_key "pgk_..." dans server.cfg')
else
    CreateThread(function()
        while true do
            poll()
            Wait(math.max(Config.PollInterval, 5) * 1000)
        end
    end)
    log('Connecteur actif : ' .. Config.BaseURL)
end
