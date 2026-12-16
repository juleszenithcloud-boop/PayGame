-- PayGame : récupère les livraisons, les exécute, accuse réception.
PayGame = PayGame or {}
PayGame.Commands = PayGame.Commands or {}

local cfg = PayGame.Config
local polling, pollStarted = false, 0
local acking = {}

sql.Query("CREATE TABLE IF NOT EXISTS paygame_done (id TEXT PRIMARY KEY, log TEXT, ts INTEGER)")

local function log(msg)
    MsgN("[PayGame] " .. msg)
end

--- Enregistre une commande Lua avec un vrai résultat.
-- fn(args, job) doit retourner : succès (bool), message (string).
function PayGame.RegisterCommand(name, fn)
    PayGame.Commands[string.lower(name)] = fn
end

local function headers()
    return { Authorization = "Bearer " .. cfg.ApiKey }
end

-- Les jobs déjà exécutés sont mémorisés : si l'ACK se perd, on ne livre pas deux fois.
local function doneLog(id)
    local v = sql.QueryValue("SELECT log FROM paygame_done WHERE id = " .. sql.SQLStr(id))
    if v == false or v == nil then return nil end
    return v
end

local function markDone(id, message)
    sql.Query("INSERT OR REPLACE INTO paygame_done (id, log, ts) VALUES (" ..
        sql.SQLStr(id) .. ", " .. sql.SQLStr(message) .. ", " .. os.time() .. ")")
end

local function ack(id, success, message)
    if acking[id] then return end
    acking[id] = true
    local ok = HTTP({
        url = cfg.BaseURL .. "/api/delivery/ack",
        method = "POST",
        headers = headers(),
        type = "application/json",
        body = util.TableToJSON({ jobId = id, success = success, log = string.sub(message, 1, 1000) }),
        success = function(code)
            acking[id] = nil
            if code ~= 200 then log("ACK refusé (HTTP " .. code .. ") pour " .. id) end
        end,
        failed = function(reason)
            acking[id] = nil
            log("ACK impossible pour " .. id .. " : " .. tostring(reason))
        end,
    })
    if ok == false then acking[id] = nil end
end

local function allowed(command)
    if #cfg.AllowedPrefixes == 0 then return true end
    for _, prefix in ipairs(cfg.AllowedPrefixes) do
        if string.sub(command, 1, #prefix) == prefix then return true end
    end
    return false
end

--- Exécute une commande. Retourne succès, message.
local function execute(job)
    local command = string.Trim(job.command or "")
    if command == "" then return false, "commande vide" end
    if string.find(command, "[\r\n]") then return false, "commande sur plusieurs lignes refusée" end
    if not allowed(command) then return false, "commande hors de AllowedPrefixes" end

    local name, rest = string.match(command, "^(%S+)%s*(.*)$")
    local handler = PayGame.Commands[string.lower(name)]
    if handler then
        local ok, success, message = pcall(handler, rest, job)
        if not ok then return false, "erreur Lua : " .. tostring(success) end
        return success == true, tostring(message or (success and "ok" or "échec"))
    end

    if IsConCommandBlocked(name) then return false, "commande bloquée par GMod : " .. name end
    game.ConsoleCommand(command .. "\n")
    -- La console ne renvoie aucun résultat : "succès" signifie "commande envoyée".
    return true, "envoyée à la console : " .. command
end

local function process(job)
    if type(job) ~= "table" or type(job.id) ~= "string" or type(job.command) ~= "string" then return end

    local previous = doneLog(job.id)
    if previous then
        ack(job.id, true, "déjà exécuté : " .. previous)
        return
    end

    local ok, success, message = pcall(execute, job)
    if not ok then success, message = false, "erreur Lua : " .. tostring(success) end
    if success then markDone(job.id, message) end
    log((success and "OK " or "ÉCHEC ") .. job.id .. " - " .. message)
    ack(job.id, success, message)
end

local function onlineIds()
    local ids = {}
    for _, ply in ipairs(player.GetHumans()) do
        local id = ply:SteamID64()
        if id then ids[#ids + 1] = id end
    end
    return table.concat(ids, ",")
end

function PayGame.Poll()
    -- Un seul appel à la fois ; au-delà de 60 s on considère la requête perdue.
    if polling and CurTime() - pollStarted < 60 then return end
    polling, pollStarted = true, CurTime()

    local url = cfg.BaseURL .. "/api/delivery/queue?limit=" .. cfg.Limit
    local online = onlineIds()
    if online ~= "" then url = url .. "&online=" .. online end

    local ok = HTTP({
        url = url,
        method = "GET",
        headers = headers(),
        success = function(code, body)
            polling = false
            if code ~= 200 then
                log("File indisponible (HTTP " .. code .. ")" .. (code == 401 and " : vérifiez la clé API" or ""))
                return
            end
            local data = util.JSONToTable(body or "")
            if not data or type(data.jobs) ~= "table" then
                log("Réponse illisible de la boutique")
                return
            end
            for _, job in ipairs(data.jobs) do process(job) end
        end,
        failed = function(reason)
            polling = false
            log("Boutique injoignable : " .. tostring(reason))
        end,
    })
    if ok == false then
        polling = false
        log("Requête HTTP refusée : vérifiez BaseURL (-allowlocalhttp pour une adresse locale)")
    end
end

-- !boutique : demande un lien wallet pour CE joueur et le copie dans son presse-papiers.
local lastAsk = {}
function PayGame.SendShopLink(ply)
    local id = ply:SteamID64()
    if not id or CurTime() - (lastAsk[id] or -30) < 30 then return end
    lastAsk[id] = CurTime()
    HTTP({
        url = cfg.BaseURL .. "/api/wallet/token",
        method = "POST",
        headers = headers(),
        type = "application/json",
        body = util.TableToJSON({ player = { username = string.sub(ply:Nick(), 1, 32), steamId64 = id } }),
        success = function(code, body)
            if not IsValid(ply) then return end
            local data = code == 200 and util.JSONToTable(body or "") or nil
            if not data or type(data.url) ~= "string" then
                ply:ChatPrint("[Boutique] Indisponible pour le moment.")
                return
            end
            -- %q échappe la chaîne avant exécution côté client.
            ply:SendLua("SetClipboardText(" .. string.format("%q", data.url) .. ")")
            ply:ChatPrint("[Boutique] Lien personnel copié : collez-le dans votre navigateur (valable 15 min, ne le partagez pas).")
        end,
        failed = function()
            if IsValid(ply) then ply:ChatPrint("[Boutique] Indisponible pour le moment.") end
        end,
    })
end

hook.Add("PlayerSay", "PayGame.ShopCommand", function(ply, text)
    if string.lower(string.Trim(text)) == "!boutique" then
        PayGame.SendShopLink(ply)
        return ""
    end
end)

if string.find(cfg.ApiKey, "REMPLACEZ", 1, true) then
    log("Non configuré : renseignez lua/paygame/sv_config.lua")
else
    timer.Create("PayGame.Poll", math.max(cfg.PollInterval, 5), 0, PayGame.Poll)
    log("Connecteur actif : " .. cfg.BaseURL)
end

concommand.Add("paygame_poll", function(ply)
    if IsValid(ply) then return end -- console serveur uniquement
    PayGame.Poll()
end)
