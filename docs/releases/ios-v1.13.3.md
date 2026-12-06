## Correctifs iOS 1.13.3 — client 1.3.3

Cette version du fork inclut le nettoyage iOS et les trois corrections de plugins préparés dans `ios-v1.13.2`. La tentative 1.13.2 a été bloquée par ses contrôles et n’a pas publié de Release.

### Correction native iOS

La compilation échouait avec les SDK Theos qui ne déclarent pas encore les classes Safari d’iOS 26.2. Le chargeur résout désormais `SFSafariSettings` et `SFSafariExtensionManager` à l’exécution et vérifie la disponibilité des sélecteurs. Les appareils plus anciens conservent le flux existant. La validation cryptographique de la session de connexion n’est pas modifiée.

### Corrections GitHub Actions

Les tests du chargeur initialisent les sous-modules versionnés, dont libffi. Les tests d’intégration des mises à jour disposent d’un PostgreSQL temporaire et d’un rôle dédié ; ils ne sont plus ignorés faute de base de données. Le lancement manuel de release sur le tag permet aussi de lancer les contrôles si l’événement push n’a pas produit d’exécution.

### Corrections de plugins incluses

Une réinstallation nettoie l’ancienne instance et préserve l’état désactivé. Une mise à jour refuse un manifeste incohérent avec la publication attendue. Le déchargement invalide les caches d’évaluation et de scan du plugin résolu, y compris par nom affiché.

Android, Obtainium et ADB ne sont plus des cibles actives. Le code commun, les crédits et la licence GPL-3.0 sont conservés.

### Limites

Aucune IPA installable ou identité Apple n’est fournie. Un éventuel `.deb` vise un jailbreak rootless compatible et un build réussi ne remplace pas un test sur iPhone. La signature des bundles du fork et son flux autonome de mises à jour ne sont pas configurés ; plusieurs fonctions réseau utilisent encore l’amont. La Release ne doit être publiée qu’après réussite effective des tests et du build natif.
