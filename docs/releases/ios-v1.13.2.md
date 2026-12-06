## Corrections du fork iOS — 1.13.2

Cette première version du fork utilise le client 1.3.3. Elle est basée sur Unbound au commit `9035a45cb994301be7dcb728b7b9b610761c19b3` et conserve la GPL-3.0 et les crédits amont.

### Plugins

- Une réinstallation arrête et nettoie l’ancienne instance avant de démarrer le nouveau bundle. Les plugins désactivés restent désactivés.
- Une mise à jour refuse un manifeste dont l’identifiant ou la version ne correspond pas à la publication attendue, sans écraser la version en cours.
- Le déchargement vide les caches d’évaluation et de scan du bon plugin, même lorsque celui-ci est désigné par son nom affiché.

### iOS et publication

Le runtime Android, les distributions Obtainium, les pilotes ADB et l’outillage d’émulateur Android ont été retirés. Les commandes d’appareil ciblent iOS par défaut et rejettent une ancienne sélection ADB. Le cœur partagé et les contrats de manifestes sont conservés pour éviter de casser les extensions.

Le build du client accepte désormais une politique de compatibilité exclusivement iOS. Les trois workflows actifs vérifient le code, construisent les bundles et le chargeur iOS, puis publient les artefacts du même commit avec des empreintes SHA-256 et SHA-512. Aucune publication vers les services amont n’est activée.

### Limites de cette version

Cette livraison n’est pas une IPA installable et ne certifie pas le fonctionnement sur iPhone. Le `.deb`, lorsqu’il est effectivement construit, vise un jailbreak rootless compatible. La signature des bundles du fork, un flux autonome de mises à jour et la signature Apple ne sont pas configurés. Plusieurs fonctions réseau utilisent encore les services amont ; une Release privée ne les remplace pas.
