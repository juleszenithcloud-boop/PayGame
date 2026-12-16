PayGame = PayGame or {}

PayGame.Config = {
    -- URL de votre boutique, sans "/" final. HTTPS en production.
    BaseURL = "https://boutique.example.com",
    -- Clé du serveur (admin PayGame > Serveurs). SECRÈTE : ne la committez jamais.
    ApiKey = "pgk_REMPLACEZ_MOI",
    -- Intervalle entre deux interrogations, en secondes.
    PollInterval = 10,
    -- Nombre maximal de jobs par interrogation (1-50).
    Limit = 20,
    -- Optionnel : débuts de commandes autorisés, ex. { "ulx ", "darkrp " }.
    -- Liste vide = tout ce que la boutique envoie est exécuté.
    AllowedPrefixes = {},
}
