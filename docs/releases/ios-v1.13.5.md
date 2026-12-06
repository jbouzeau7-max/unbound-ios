## Correctifs iOS 1.13.5 — plugins

Cette version ajoute uniquement des corrections de code validées dans le fork iOS.

### Plugins

- **Channel Typing Indicators 1.0.11** : les avatars et le bouton `+N` exposent maintenant des rôles, labels et indications d’action adaptés à l’accessibilité iOS, sans modifier le filtrage ni les interactions existantes.
- **Preview Message 1.2.5** : si le résolveur Discord renvoie une réponse vide ou inexploitable, le plugin utilise désormais son fallback Open Graph au lieu d’abandonner l’aperçu.
- **Live Activities partagé** : les activités mal formées renvoyées par le pont natif sont ignorées avant tout appel de terminaison.

### Vérifications

- Validation des manifestes et changelogs : réussie.
- Typecheck plugins : 234 plugins réussis.
- Tests plugins : 469 réussis, 0 échec ; 217 plugins validés.
- Build de tous les plugins : réussi. Les avertissements `hermesc` Linux ARM sont connus et le runner macOS GitHub reste la référence pour le bytecode natif.

### Limites

Cette Release ne fournit pas d’IPA Discord, de signature Apple ou de clé d’attestation native. Le paquet `.deb` produit par le workflow reste rootless et peut afficher l’avertissement d’intégrité tant que le secret GitHub `ATTESTATION_PK` n’est pas configuré. Les fonctions Bluetooth Audio Fix complète, gestionnaire de notifications avancé, Dynamic Island riche, Call Timer, Unread Count Badge, Voice Server Info et Open In App nécessitent encore des lots de code séparés ou des APIs natives qui ne sont pas honnêtement disponibles dans un plugin JS seul.
