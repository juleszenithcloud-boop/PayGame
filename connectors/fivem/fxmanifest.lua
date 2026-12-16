fx_version 'cerulean'
game 'gta5'

name 'paygame'
description 'Connecteur de livraison PayGame'
version '1.0.0'

-- Scripts serveur uniquement : la clé API ne doit jamais atteindre les clients.
server_scripts {
    'config.lua',
    'server.lua',
}
