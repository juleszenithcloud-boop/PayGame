package dev.paygame.connector;

import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import java.io.File;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.stream.Collectors;
import org.bukkit.Bukkit;
import org.bukkit.configuration.file.YamlConfiguration;
import org.bukkit.entity.Player;
import org.bukkit.plugin.java.JavaPlugin;

/** Interroge la file PayGame, exécute les commandes sur le thread principal et accuse réception. */
public final class PayGamePlugin extends JavaPlugin {
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();
    private final AtomicBoolean polling = new AtomicBoolean();
    private File doneFile;
    private YamlConfiguration done;
    private String baseUrl;
    private String apiKey;

    @Override
    public void onEnable() {
        saveDefaultConfig();
        baseUrl = getConfig().getString("base-url", "").replaceAll("/+$", "");
        apiKey = getConfig().getString("api-key", "");
        doneFile = new File(getDataFolder(), "done.yml");
        done = YamlConfiguration.loadConfiguration(doneFile);

        if (apiKey.isBlank() || baseUrl.isBlank()) {
            getLogger().warning("Non configuré : renseignez base-url et api-key dans config.yml");
            return;
        }
        long ticks = Math.max(5, getConfig().getInt("poll-interval-seconds", 10)) * 20L;
        // La liste des joueurs se lit sur le thread principal ; le réseau se fait à part.
        Bukkit.getScheduler().runTaskTimer(this, this::poll, 100L, ticks);
        getLogger().info("Connecteur actif : " + baseUrl);
    }

    private HttpRequest.Builder request(String path) {
        return HttpRequest.newBuilder(URI.create(baseUrl + path))
                .timeout(Duration.ofSeconds(20))
                .header("Authorization", "Bearer " + apiKey);
    }

    private void poll() {
        if (!polling.compareAndSet(false, true)) return;
        String online = Bukkit.getOnlinePlayers().stream()
                .map(p -> p.getUniqueId().toString())
                .collect(Collectors.joining(","));
        int limit = Math.min(50, Math.max(1, getConfig().getInt("limit", 20)));
        String path = "/api/delivery/queue?limit=" + limit + (online.isEmpty() ? "" : "&online=" + online);

        http.sendAsync(request(path).GET().build(), HttpResponse.BodyHandlers.ofString())
                .whenComplete((res, err) -> {
                    if (err != null) {
                        polling.set(false);
                        getLogger().warning("Boutique injoignable : " + err.getMessage());
                    } else if (res.statusCode() != 200) {
                        polling.set(false);
                        getLogger().warning("File indisponible (HTTP " + res.statusCode() + ")");
                    } else if (isEnabled()) {
                        Bukkit.getScheduler().runTask(this, () -> handle(res.body()));
                    }
                });
    }

    /** Thread principal. */
    private void handle(String body) {
        try {
            for (JsonElement el : JsonParser.parseString(body).getAsJsonObject().getAsJsonArray("jobs")) {
                process(el.getAsJsonObject());
            }
        } catch (RuntimeException e) {
            getLogger().warning("Réponse illisible : " + e.getMessage());
        } finally {
            polling.set(false);
        }
    }

    private void process(JsonObject job) {
        String id = job.get("id").getAsString();
        if (!id.matches("[A-Za-z0-9_-]{1,64}")) return;

        // Anti-doublon : un job déjà réussi n'est pas rejoué, seulement ré-accusé.
        String previous = done.getString(id);
        if (previous != null) {
            ack(id, true, "déjà exécuté : " + previous);
            return;
        }

        Result result;
        try {
            result = execute(job);
        } catch (RuntimeException e) {
            result = new Result(false, "erreur : " + e.getMessage());
        }
        if (result.success) {
            done.set(id, result.message);
            try {
                done.save(doneFile);
            } catch (IOException e) {
                getLogger().severe("Impossible d'écrire done.yml : " + e.getMessage());
            }
        }
        getLogger().info((result.success ? "OK " : "ÉCHEC ") + id + " - " + result.message);
        ack(id, result.success, result.message);
    }

    private record Result(boolean success, String message) {}

    private Result execute(JsonObject job) {
        String command = job.get("command").getAsString().trim();
        boolean asPlayer = command.startsWith("player:");
        if (asPlayer) command = command.substring("player:".length()).trim();
        if (command.startsWith("/")) command = command.substring(1);
        if (command.isEmpty() || command.contains("\n") || command.contains("\r")) return new Result(false, "commande invalide");

        List<String> prefixes = getConfig().getStringList("allowed-prefixes");
        final String cmd = command;
        if (!prefixes.isEmpty() && prefixes.stream().noneMatch(cmd::startsWith)) {
            return new Result(false, "commande hors de allowed-prefixes");
        }

        if (!asPlayer) {
            boolean ok = Bukkit.dispatchCommand(Bukkit.getConsoleSender(), cmd);
            return new Result(ok, (ok ? "console : " : "commande inconnue ou refusée : ") + cmd);
        }

        if (!getConfig().getBoolean("allow-player-commands", true)) return new Result(false, "commandes joueur désactivées");
        JsonElement uuid = job.getAsJsonObject("player").get("uuid");
        Player player = uuid == null || uuid.isJsonNull() ? null : Bukkit.getPlayer(UUID.fromString(uuid.getAsString()));
        if (player == null) return new Result(false, "joueur hors ligne");
        boolean ok = player.performCommand(cmd);
        return new Result(ok, (ok ? "joueur : " : "commande joueur refusée : ") + cmd);
    }

    private void ack(String id, boolean success, String message) {
        JsonObject payload = new JsonObject();
        payload.addProperty("jobId", id);
        payload.addProperty("success", success);
        payload.addProperty("log", message.length() > 1000 ? message.substring(0, 1000) : message);
        HttpRequest req = request("/api/delivery/ack")
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(payload.toString()))
                .build();
        http.sendAsync(req, HttpResponse.BodyHandlers.discarding()).whenComplete((res, err) -> {
            // En cas de perte, la boutique redistribuera le job et done.yml évitera le doublon.
            if (err != null) getLogger().warning("ACK impossible pour " + id + " : " + err.getMessage());
            else if (res.statusCode() != 200) getLogger().warning("ACK refusé (HTTP " + res.statusCode() + ") pour " + id);
        });
    }
}
