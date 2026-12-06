## Correctifs iOS 1.13.6 — publication et plugins

La tentative `ios-v1.13.5` n’a pas été publiée : le manifeste Release Please était resté en 1.13.4 alors que le chargeur indiquait 1.13.5. Les bundles, la compilation native et le scan de sécurité avaient réussi, mais le test de cohérence des versions a bloqué la publication. Le tag précédent est conservé, sans déplacement ni réutilisation de ses binaires.

### Correction de publication

Le tag, `packages/loader/version.json`, le manifeste Release Please et `packages/loader/ios/control` sont alignés sur 1.13.6. Le validateur de tags contrôle désormais aussi le manifeste et le paquet natif **avant** les compilations coûteuses. Des tests de régression couvrent une version obsolète, un manifeste incomplet et une ligne de version native absente ou dupliquée. Aucun test bloquant n’est désactivé.

### Corrections de plugins incluses

**Channel Typing Indicators 1.0.11** ajoute des labels et rôles d’accessibilité aux avatars et au bouton de débordement. **Preview Message 1.2.5** utilise son fallback Open Graph lorsque Discord renvoie un aperçu inexploitable. Ce dernier est le plugin de prévisualisation avant envoi : il ne constitue pas encore le plugin demandé pour prévisualiser un message Discord lié par appui long. Le helper **Live Activities** ignore les entrées natives mal formées lors du nettoyage des activités.

Le lot plugins a passé la validation, le typecheck, les tests et la compilation locale. La publication reste conditionnée à la réussite du workflow complet sur ce nouveau commit ; les assets sont reconstruits depuis ses sources.

### Ce que cette version ne fournit pas

Ce lot ne crée pas encore les dix fonctionnalités demandées. AirPlay n’a pas été modifié dans cette version. Open In App, Message Link Preview par appui long, Call Timer, Unread Count Badge par salon, Voice Server Info avec ping, notifications intelligentes et l’intégration Dynamic Island enrichie restent à implémenter et à tester. Le routage Bluetooth pendant un appel doit faire l’objet d’un travail natif séparé ; aucun changement audio risqué n’est appliqué ici.

Aucune IPA Discord ni signature Apple n’est fournie. Le `.deb` reste un tweak iOS rootless. L’attestation native n’est pas configurée : cette version **ne corrige pas** `SECURITY WARNING (10)` et ne désactive pas le contrôle d’intégrité. Les tests de compilation ne garantissent pas la compatibilité sur l’iPhone de l’utilisateur. La licence GPL-3.0 et les crédits amont sont conservés.
