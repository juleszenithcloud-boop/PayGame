# Connecteur Garry's Mod

Addon serveur qui exécute les livraisons et révocations PayGame.

## Installation

1. Copiez le contenu de ce dossier dans `garrysmod/addons/paygame/`.
2. Dans l'admin PayGame (**Serveurs**), créez un serveur GMod et copiez sa clé `pgk_…`.
3. Éditez `lua/paygame/sv_config.lua` (`BaseURL`, `ApiKey`).
4. Redémarrez le serveur : la console affiche `[PayGame] Connecteur actif`.

`paygame_poll` (console serveur) force une interrogation.

## Solde wallet

Un joueur tape `!boutique` dans le chat : un lien personnel (valable 15 minutes) est copié dans son presse-papiers. Il lui permet de payer avec son solde. Un SteamID étant public, seul ce jeton émis en jeu autorise la dépense.

## À savoir

- **Serveur vide** : GMod hiberne et suspend timers et HTTP. Ajoutez `sv_hibernate_think 1` à `server.cfg`.
- **Boutique en local** : GMod bloque les adresses locales, lancez `srcds` avec `-allowlocalhttp`.
- **Résultat des commandes** : la console ne renvoie rien. Pour une commande console, `success` signifie « envoyée ». Pour un résultat vérifié, enregistrez un handler Lua :

```lua
PayGame.RegisterCommand("vip_grant", function(args, job)
    local ply = player.GetBySteamID64(string.Trim(args))
    if not IsValid(ply) then return false, "joueur absent" end
    ply:SetUserGroup("vip")
    return true, "grade appliqué à " .. ply:Nick()
end)
```

  Commande du pack : `vip_grant {steamid64}` (avec « joueur en ligne requis »).
- **ULX** attend un SteamID classique : `ulx adduserid "{steamid}" vip`.
- **Pas de double livraison** : les jobs exécutés sont mémorisés (table SQLite `paygame_done`) et simplement ré-accusés.
- **Sécurité** : la boutique peut exécuter des commandes sur votre serveur. Utilisez HTTPS et, si possible, `AllowedPrefixes`. La clé reste côté serveur.
