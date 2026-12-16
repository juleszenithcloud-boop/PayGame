Config = {
    -- URL de la boutique, sans "/" final.
    BaseURL = GetConvar('paygame_url', 'https://boutique.example.com'),
    -- Clé du serveur (admin PayGame > Serveurs). Mettez-la dans server.cfg, pas dans ce fichier :
    --   set paygame_api_key "pgk_..."
    ApiKey = GetConvar('paygame_api_key', ''),
    PollInterval = 10, -- secondes (minimum 5)
    Limit = 20, -- 1 à 50
    -- Débuts de commandes autorisés, ex. { 'add_principal ', 'givemoney ' }. Vide = tout.
    AllowedPrefixes = {},
}
