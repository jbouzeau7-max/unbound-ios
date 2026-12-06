## Correctifs iOS 1.13.4 — client 1.3.3

Cette version reprend le nettoyage iOS et les correctifs de plugins préparés dans les versions 1.13.2 et 1.13.3. Leurs tentatives de publication ont été bloquées par les contrôles : aucune Release correspondante n’a été publiée.

### Correction de compilation native

Le passage direct de clang-format sur le fichier Logos `Sideloading.xm` avait séparé les directives `%hook`, `%end`, `%orig` et `%init`, empêchant la compilation. Les hooks et leurs signatures Objective-C sont rétablis à partir du code amont ; les correctifs Safari par résolution dynamique et leurs gardes de disponibilité sont conservés.

Le fichier est désormais formaté avec l’outil du dépôt, qui protège les directives Logos. Un test de régression refuse leur forme espacée et vérifie la présence des hooks essentiels. Le préprocesseur officiel Logos a également traité le fichier avec succès sous Linux.

### Correctifs déjà inclus

- Réinstallation d’un plugin : nettoyage de l’instance précédente et conservation de l’état désactivé.
- Mise à jour : refus d’un manifeste dont l’identifiant ou la version ne correspond pas à la publication attendue.
- Déchargement : invalidation des caches du plugin réellement résolu.
- Résolution dynamique des nouvelles API Safari, sans exiger leurs déclarations dans le SDK de compilation.
- Retrait du runtime Android, d’Obtainium et d’ADB des cibles actives.
- GitHub Actions : sous-modules natifs initialisés et PostgreSQL temporaire pour les tests d’intégration.

Lors de la tentative 1.13.3, les jobs bundles, tests du chargeur, sécurité et validation ont réussi sur GitHub. Seule la compilation native a échoué sur les directives Logos. La publication 1.13.4 reste bloquée jusqu’à la réussite des contrôles et de sa compilation native propre ; aucun ancien binaire amont n’est réétiqueté.

### Limites

Il ne s’agit pas d’une publication officielle de l’amont. Aucune IPA installable ou identité Apple n’est fournie. Le paquet `.deb` vise un environnement jailbreak rootless compatible ; une compilation réussie ne remplace pas un test sur iPhone. La signature des bundles du fork et un flux autonome de mises à jour ne sont pas configurés. Plusieurs fonctions réseau restent liées à l’infrastructure amont. Les crédits et la licence GPL-3.0 sont conservés.
