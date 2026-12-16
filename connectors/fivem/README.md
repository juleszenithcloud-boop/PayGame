# Connecteur FiveM

1. Copiez ce dossier dans `resources/paygame/`.
2. Dans l'admin PayGame (**Serveurs**), créez un serveur FiveM et copiez sa clé.
3. Dans `server.cfg` :

```cfg
set paygame_url "https://boutique.example.com"
set paygame_api_key "pgk_..."
ensure paygame
```

Les joueurs sont identifiés par leur licence Rockstar (`license:…`). La ressource doit avoir le droit d'exécuter vos commandes (ACE), par exemple `add_ace resource.paygame command allow`.

`ExecuteCommand` ne renvoie rien : « succès » signifie « envoyée ». Pour un résultat vérifié :

```lua
exports.paygame:RegisterCommand('vip_grant', function(args, job)
    -- ... votre logique ESX / QBCore
    return true, 'VIP appliqué'
end)
```
