# Connecteur Minecraft (Paper / Spigot 1.20+, Java 17+)

```sh
mvn -f connectors/minecraft/pom.xml package
```

1. Copiez `target/paygame-connector-1.0.0.jar` dans `plugins/`, démarrez puis arrêtez le serveur.
2. Créez un serveur Minecraft dans l'admin PayGame, puis renseignez `base-url` et `api-key` dans `plugins/PayGame/config.yml`.
3. Redémarrez.

Les joueurs sont identifiés par leur UUID (en mode hors ligne, l'UUID diffère de celui de Mojang). Commandes console par défaut (`lp user {uuid} parent add vip`) ; préfixez par `player:` pour l'exécuter en tant que joueur (cochez « joueur en ligne requis »).
