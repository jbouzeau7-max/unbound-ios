<div align="center">

<img src="./assets/logo.png" width="120" alt="Logo Unbound" />

<h1>Unbound iOS</h1>

<b>Fork privé de Unbound, consacré à Discord sur iPhone.</b>

[Guide du fork](./docs/ios-fork.md) · [Releases du fork](https://github.com/jbouzeau7-max/unbound-ios/releases) · [Licence GPL-3.0](./LICENSE)

</div>

## Origine et périmètre

Ce dépôt, **`jbouzeau7-max/unbound-ios`**, est un fork de [marioparaschiv/unbound](https://github.com/marioparaschiv/unbound), initialement basé sur le commit [`9035a45`](https://github.com/marioparaschiv/unbound/commit/9035a45cb994301be7dcb728b7b9b610761c19b3). Il conserve le travail, les crédits et la licence du projet d’origine. Ce n’est ni une distribution officielle de Discord ni une release officielle de l’équipe Unbound.

Le périmètre de production de ce fork est **exclusivement iOS** : client, plugins compatibles iOS et chargeur natif iOS. Android n’est pas une cible de compilation, de publication ou de support. Des références historiques ou abstractions communes peuvent subsister dans les sources et la documentation héritée ; elles ne constituent pas une prise en charge Android.

Unbound est une modification du client Discord qui permet de charger des addons : plugins, thèmes, polices et packs d’icônes. Les changements internes de Discord peuvent casser cette intégration. Une compilation réussie ne prouve pas la compatibilité sur iPhone et ce fork ne promet pas de corriger tous les bugs, ni de rendre tous les plugins compatibles.

## Télécharger : quel fichier choisir ?

Les [GitHub Releases du fork](https://github.com/jbouzeau7-max/unbound-ios/releases) sont la référence pour ses livrables. Le dépôt est privé : il faut un accès GitHub autorisé pour les consulter et les télécharger.

- **Bundle JavaScript / bytecode Hermes** : le client Unbound injecté dans Discord, et les bundles des plugins. Les archives ZIP correspondantes ne s’installent pas comme une application iOS. Il faut déjà un chargeur fonctionnel et compatible.
- **Chargeur natif `.dylib` / paquet `.deb`** : le code qui permet l’injection. Le `.deb` produit vise un jailbreak rootless compatible ; la bibliothèque `.dylib` est un composant natif, pas une application. Sa présence seule ne suffit pas à fabriquer une IPA utilisable.
- **IPA installable et signée** : une application Discord préparée avec le chargeur et ses dépendances, puis signée et provisionnée pour l’appareil ou la méthode d’installation. **La chaîne de release du fork ne fournit pas actuellement d’IPA.** Elle ne fournit ni copie déchiffrée de Discord ni identité de signature Apple.

Ne renommez pas une archive ZIP ou un `.deb` en `.ipa`. Les outils de sideloading ne peuvent pas transformer un simple bundle JS en application. Les guides amont qui proposent `Unbound.ipa`, `loader-latest` ou `repo.unbound.rip` concernent les distributions **amont**, pas ce fork.

## Mises à jour et autonomie

Le contrat de publication du fork est un tag **`ios-vX.Y.Z`**, correspondant à la version de `packages/loader/version.json`. Les artefacts doivent être construits depuis le commit tagué par la même exécution CI, puis publiés dans les Releases de ce dépôt avec leurs métadonnées et sommes de contrôle. Une publication n’est acquise qu’après réussite des contrôles et de la compilation native ; voir le [contrat détaillé](./docs/ios-fork.md#contrat-de-publication).

Une Release GitHub ne remplace pas automatiquement le serveur de mise à jour d’Unbound. Le chargeur utilise encore par défaut `https://builds.unbound.rip/`, et le catalogue de plugins ainsi que plusieurs fonctions réseau utilisent l’API amont. Les liens privés de GitHub ne sont pas un flux public directement exploitable par le chargeur. Les signatures de bundles, l’attestation native et la signature Apple sont trois mécanismes distincts.

Pour tester son propre client sans publier de serveur, on peut compiler localement, servir le bundle sur son réseau de confiance et configurer l’URL personnalisée du chargeur. Des plugins déjà compilés peuvent aussi être copiés localement. Cela rend le code testé indépendant du catalogue amont, mais ne réimplémente ni marketplace, ni comptes, ni synchronisation. L’[audit des chemins et URL](./docs/ios-fork.md#services-et-url-encore-liés-à-lamont) décrit exactement ce qui reste externe et les limites de confiance.

## Développer et vérifier

Il faut Bun pour les workspaces JavaScript/TypeScript, Go pour l’outillage du chargeur, et un iPhone avec une installation compatible pour les tests réels. La compilation native iOS nécessite macOS/Xcode, un SDK iOS, Theos et les dépendances natives ; elle ne se valide pas entièrement dans un environnement Linux.

```bash
git clone --recurse-submodules https://github.com/jbouzeau7-max/unbound-ios.git
cd unbound-ios
bun install
bun run typecheck
bun run client:test
bun run plugins:validate
bun run plugins:test
bun run loader:test
bun run loader:validate
```

Une dépendance ou un sous-module indisponible est un échec à diagnostiquer, pas une raison de récupérer silencieusement un ancien binaire amont. Les workflows sous [`.github/workflows`](./.github/workflows) décrivent l’environnement de compilation utilisé par le fork.

Pour reconstruire et servir le client sur le réseau local :

```bash
bun run --cwd packages/client dev
```

Ou, sans surveillance des changements :

```bash
bun run --cwd packages/client build
bun run --cwd packages/client serve
```

Sur l’iPhone, l’URL doit être celle de l’ordinateur affichée par le serveur, pas `localhost`. Les instructions de configuration, de récupération et les précautions de signature sont dans le [guide iOS du fork](./docs/ios-fork.md). Les contrôles CI ne remplacent pas la [checklist sur iPhone réel](./docs/ios-fork.md#checklist-courte-sur-un-iphone-réel).

## Organisation du code

Le runtime est dans [`packages/client`](./packages/client), les plugins dans [`packages/plugins`](./packages/plugins), et le chargeur dans [`packages/loader`](./packages/loader), avec son cœur commun C++ et son intégration iOS. Le SDK public est dans [`packages/api`](./packages/api) ; [`packages/cli`](./packages/cli) et [`packages/debugger`](./packages/debugger) fournissent les outils de développement.

[`apps/web`](./apps/web) contient le serveur et le site amont. Leur présence dans le monorepo ne signifie pas qu’un service du fork est déployé. Le code de ce fork peut être compilé et distribué sans recréer ce site, mais les fonctionnalités connectées restent dépendantes de leur fournisseur tant qu’elles ne sont pas explicitement remplacées ou désactivées.

La [documentation héritée](./docs), notamment [l’architecture](./docs/developer/core/architecture.mdx), [les plugins](./docs/developer/getting-started/first-plugin.mdx) et [le stockage iOS](./docs/developer/loader/ios.mdx), reste utile pour comprendre le projet. Ses instructions multiplateformes et ses liens de téléchargement amont ne constituent pas le contrat de distribution du fork ; le présent README et [`docs/ios-fork.md`](./docs/ios-fork.md) font foi pour ce périmètre.

## Sécurité des plugins et signalement

Un plugin exécute du code dans le contexte de Discord et peut accéder à des fonctions natives. Les protections contre les crashes, le consentement et les signatures ne sont pas une garantie d’innocuité ni un bac à sable de sécurité. N’installez que du code et des mises à jour dont vous connaissez la provenance, et activez les plugins un par un.

Sauvegardez le dossier Unbound avant un test. Ne publiez jamais de jeton Discord/GitHub, certificat Apple, profil de provisionnement ou fichier de réglages non expurgé. Une alerte d’intégrité ne doit pas être ignorée pour obtenir une application « qui démarre ».

Pour un problème propre au fork, utilisez [ses issues](https://github.com/jbouzeau7-max/unbound-ios/issues), avec le commit testé, les versions iOS/Discord/chargeur, les plugins actifs et des étapes de reproduction. Certains boutons de signalement intégrés pointent encore vers l’amont : vérifiez la destination avant l’envoi. Ne déclarez pas un bug corrigé sans préciser les tests effectivement réalisés.

## Contribuer

Lisez [`AGENTS.md`](./AGENTS.md), respectez les conventions des fichiers voisins et gardez les changements ciblés. Exécutez les contrôles de types, de formatage, de lint et les tests correspondant aux composants modifiés. Une modification de plugin doit aussi être vérifiée sur l’appareil : activation, désactivation, redémarrage et récupération.

## Remerciements

Ce fork remercie d’abord [Mario P. / @marioparaschiv](https://github.com/marioparaschiv) et [l’ensemble des contributeurs d’Unbound](https://github.com/marioparaschiv/unbound/graphs/contributors). Les remerciements complets du README amont sont conservés ci-dessous :

- [@acquitelol](https://github.com/acquitelol), pour le bundle, le debugger et plusieurs idées.
- [@castdrian](https://github.com/castdrian), pour le chargeur iOS, vbound, autosupport, le service de déchiffrement automatique et l’automatisation des builds / pipelines CI.
- [@NotZoeyDev](https://github.com/NotZoeyDev), pour [Enmity](https://github.com/enmity-mod) et pour avoir ouvert la voie aux modifications de clients sur iOS et sur mobile en général.
- [@rushiiMachine](https://github.com/rushiiMachine), pour [libunbound-android](https://github.com/marioparaschiv/unbound/tree/main/packages/loader/android), désormais intégré au chargeur amont. Ce crédit historique demeure même si Android est hors du périmètre du fork.

Le [serveur Discord amont](https://discord.gg/rMdzhWUaGT), la [documentation en ligne amont](https://unbound.rip/docs) et [l’historique des étoiles amont](https://star-history.com/#marioparaschiv/unbound&Date) restent les ressources du projet d’origine ; ils ne sont pas des services propres à ce dépôt privé.

## Licence

Unbound et ce fork restent sous [GNU General Public License v3.0 — GPL-3.0](./LICENSE). Le texte intégral de la licence est conservé dans `LICENSE`, ainsi que les notices de droits et les licences des composants tiers dans leurs emplacements d’origine. Toute redistribution doit respecter cette licence, notamment les obligations relatives au code source correspondant et aux notices. Le caractère privé du dépôt ne change pas la licence et ne donne aucun droit supplémentaire sur Discord ou sur les services amont.
