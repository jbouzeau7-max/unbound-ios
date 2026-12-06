# Guide du fork Unbound iOS

Ce guide concerne le dépôt privé [`jbouzeau7-max/unbound-ios`](https://github.com/jbouzeau7-max/unbound-ios), dérivé de [`marioparaschiv/unbound`](https://github.com/marioparaschiv/unbound) au commit `9035a45cb994301be7dcb728b7b9b610761c19b3`. Le périmètre de production est iOS uniquement. Les documents amont conservés sous `docs/user` et `docs/developer` décrivent aussi des services ou plateformes qui ne sont pas distribués par ce fork.

## Ce qu’une release permet réellement

Le **client** est du JavaScript et du bytecode Hermes chargé à l’intérieur de Discord. Il faut un chargeur natif déjà installé, une version compatible de Discord et le bon runtime. Un ZIP de client ou de plugins n’est pas une application.

Le **chargeur** est du code natif iOS. Sa bibliothèque `.dylib` peut faire partie d’un paquet rootless `.deb` destiné à un appareil jailbreaké compatible. Ce paquet n’est pas une IPA, et son installation ne dispense pas de vérifier les dépendances, notamment ElleKit. Le Makefile iOS se trouve dans [`packages/loader/ios/Makefile`](../packages/loader/ios/Makefile).

Une **IPA installable** exige une copie source de Discord autorisée et exploitable pour cette préparation, l’injection du chargeur et de son runtime, la conservation des ressources et extensions nécessaires, puis une signature et un provisionnement acceptés sur l’iPhone. Aucune IPA ni identité Apple n’est livrée par les workflows actuels du fork. Le simple fait de compiler une `.dylib`, de signer un manifeste JS ou de calculer un SHA-256 ne remplit pas ces conditions.

Les guides amont renvoient à `https://repo.unbound.rip`, à `https://repo.unbound.rip/app-repo.json` et à `https://github.com/marioparaschiv/unbound/releases/download/loader-latest/Unbound.ipa`. Ce sont des distributions amont, **pas** des mises à jour du code corrigé de ce fork. Ne les présentez pas comme des artefacts reconstruits depuis son commit.

## Contrat de publication

Le tag stable est **`ios-vX.Y.Z`**. Il doit correspondre exactement à la version enregistrée dans [`packages/loader/version.json`](../packages/loader/version.json), et viser le commit contenant les corrections. Les versions du client et des plugins restent dans leurs propres manifestes ; le numéro du tag ne les remplace pas.

Pour chaque lot corrigé, incrémentez la version du chargeur, celle du client ou des plugins concernés, puis ajoutez les notes dans `docs/releases/ios-vX.Y.Z.md`. Faites les tests, commitez les changements et poussez `main`, puis le nouveau tag. Le workflow intègre ces notes aux métadonnées et à la Release. Une correction non poussée, ou un simple nouveau commit sans tag, ne publie pas de version. Le workflow ne détecte ni ne corrige les futurs bugs de façon autonome.

Si aucun run n’apparaît après le push du tag, lancez explicitement le workflow sur ce tag : `gh workflow run ios-release.yml --repo jbouzeau7-max/unbound-ios --ref ios-vX.Y.Z`. Ne le lancez pas sur `main` : la validation attend un tag iOS et refuse une branche. Contrôlez ensuite le résultat dans Actions ; une commande de lancement acceptée ne prouve pas qu’une Release a été publiée.

Les workflows actifs sont désormais présents : [`ios-ci.yml`](../.github/workflows/ios-ci.yml), [`ios-loader.yml`](../.github/workflows/ios-loader.yml) et [`ios-release.yml`](../.github/workflows/ios-release.yml). Le dernier déclenche les contrôles et le build natif pour le commit tagué. Il ne publie que si ces deux parties réussissent. Les anciens workflows sont archivés dans [`docs/upstream-workflows`](./upstream-workflows) ; ils ne constituent pas une chaîne de publication à réactiver.

Le contrat des assets, vérifié par [`scripts/ios-release.py`](../scripts/ios-release.py), est le suivant :

- `unbound-ios-client.zip` contient les sorties du client, son manifeste et ses variantes JS/Hermes.
- `unbound-ios-plugins.zip` contient les plugins reconstruits dont le manifeste annonce iOS, ou ne restreint pas les plateformes. Cette sélection n’est pas une certification de fonctionnement sur appareil.
- Le ou les `.deb` proviennent du build natif rootless de cette même exécution. Les symboles natifs sont joints lorsqu’ils existent.
- `ios-build.json`, `commit.txt`, les révisions des outils/sous-modules et les notes de build donnent la provenance et les limites.
- `SHA256SUMS.txt` et `SHA512SUMS.txt` permettent de vérifier l’intégrité des fichiers téléchargés. `RELEASE-NOTES.md` précise notamment l’absence d’IPA et de chaîne de signature de bundles configurée.

Le manifeste client doit correspondre au commit source ; ses empreintes sont vérifiées. Le commit des assets natifs doit être le même. Les anciens répertoires de sortie sont supprimés avant reconstruction. La chaîne ne réétiquette pas un téléchargement de release amont comme un correctif du fork.

La publication se fait uniquement dans les [Releases du fork](https://github.com/jbouzeau7-max/unbound-ios/releases), d’abord en brouillon, puis en publication après transfert des fichiers. Le token Actions standard doit avoir `contents: write` sur le job prévu. Une release déjà existante n’est pas écrasée automatiquement ; un brouillon restant après échec doit être examiné avant une nouvelle tentative.

Le dépôt privé doit pouvoir exécuter GitHub Actions, disposer du quota nécessaire et autoriser le runner macOS. Theos et les SDK sont actuellement récupérés depuis leur HEAD ; leurs révisions sont enregistrées, mais la construction native n’est donc pas encore entièrement reproductible. L’état réel de l’exécution Actions et de la Release doit être vérifié avant d’annoncer une publication réussie.

Après téléchargement de **tous** les assets au même endroit, on peut contrôler les empreintes sur ordinateur :

```bash
# Linux
sha256sum -c SHA256SUMS.txt

# macOS
shasum -a 256 -c SHA256SUMS.txt
```

Les checksums n’authentifient pas à eux seuls l’éditeur : leur provenance compte aussi. Le contrôle de types et la CI ne prouvent pas qu’un iPhone donné démarre, que la signature est acceptée ou qu’un plugin fonctionne dans Discord.

## Services et URL encore liés à l’amont

Cet inventaire vient de la lecture des sources locales et des documents amont, pas d’une vérification de disponibilité des services distants. Les URL ci-dessous sont les destinations ou valeurs par défaut observées ; aucun serveur ou site du fork n’a été créé pour les remplacer.

### Téléchargement automatique du client

[`packages/loader/core/src/LoaderUpdater.cpp`](../packages/loader/core/src/LoaderUpdater.cpp) utilise par défaut **`https://builds.unbound.rip/`**. Il consulte `manifest.json` et choisit les bundles selon la version du bytecode Hermes. `loader.update.url` permet une source personnalisée, et `UNBOUND_BUNDLE_URL` est transmis par le Makefile iOS comme valeur de compilation `UNBOUND_DEFAULT_BUNDLE_URL`.

Une Release GitHub ne modifie pas ces réglages. Le chargeur n’extrait pas `unbound-ios-client.zip` pour en faire un flux. Dans un dépôt privé, une URL d’asset n’est pas un téléchargement public anonyme ; l’authentification GitHub et les redirections ne sont pas implémentées par le simple choix d’une URL de bundle. N’insérez jamais de token personnel dans une URL enregistrée sur le téléphone.

[`packages/client/src/updates/important-update.ts`](../packages/client/src/updates/important-update.ts) conserve **`https://builds.unbound.rip/manifest.json`** pour la décision de notification des mises à jour importantes sur son canal publié `stable`. Le canal CI du fork est `ios` ; cela ne crée pas un manifeste publié indépendant et ne redirige pas le téléchargement natif.

[`packages/loader/ios/control`](../packages/loader/ios/control) contient aussi des liens de présentation et d’icône sous `https://builds.unbound.rip/repo/`. Ce sont des métadonnées du paquet, pas un dépôt de paquets du fork.

### API, marketplace et mises à jour des plugins

[`packages/contracts/src/api.ts`](../packages/contracts/src/api.ts) donne **`https://unbound.rip`** comme origine API par défaut. [`packages/client/scripts/build/constants.ts`](../packages/client/scripts/build/constants.ts) accepte `UNBOUND_API_URL` à la compilation ; le schéma réduit cette valeur à son origine HTTP(S). Ce n’est ni une URL d’archive ni un préfixe de chemin arbitraire.

[`packages/client/src/account/client.ts`](../packages/client/src/account/client.ts) construit le client HTTP partagé. [`packages/client/src/marketplace/state.ts`](../packages/client/src/marketplace/state.ts) demande **`GET /api/v1/catalog`** et met le catalogue en cache dans `Unbound/Marketplace/catalog.json`. Un cache ancien peut rester lisible en cas de panne ; il ne donne pas accès à de nouveaux bundles indisponibles.

[`packages/client/src/updates/addon-updates.ts`](../packages/client/src/updates/addon-updates.ts) utilise **`POST /api/v1/updates`** ; [`packages/client/src/updates/loader-updates.ts`](../packages/client/src/updates/loader-updates.ts) utilise **`GET /api/v1/loader/updates`**. Publier un plugin corrigé dans une Release du fork ne l’enregistre pas dans cette base amont. Les téléchargements et versions proposés par l’API restent ceux de son opérateur, même si l’identifiant du plugin est le même.

Le serveur correspondant se trouve dans [`apps/web/src/routes/api/v1`](../apps/web/src/routes/api/v1), [`apps/web/src/endpoints/get-catalog.ts`](../apps/web/src/endpoints/get-catalog.ts) et [`apps/web/src/lib/marketplace.ts`](../apps/web/src/lib/marketplace.ts). Le stockage de publication est décrit dans [`apps/web/src/lib/storage.ts`](../apps/web/src/lib/storage.ts) : un bucket S3 privé de validation et un bucket public d’artefacts approuvés derrière `CDN_URL`. **Le domaine CDN des addons n’est pas déductible d’une URL fixe unique : il dépend de la configuration serveur et des liens d’artefacts renvoyés.**

[`apps/web/src/lib/env.ts`](../apps/web/src/lib/env.ts) requiert notamment `PUBLIC_URL`, `CDN_URL`, `DATABASE_URL`, `DATABASE_DIRECT_URL`, les paramètres et secrets S3 et `BETTER_AUTH_SECRET`. Un fork GitHub seul ne recrée donc ni catalogue, ni stockage, ni procédures de revue/publication. Le présent travail ne déploie pas ce backend.

### Comptes, OAuth et synchronisation

[`packages/client/src/account/api.ts`](../packages/client/src/account/api.ts) utilise **`GET` et `POST /api/v1/auth/discord`** pour une session Unbound, puis `/api/v1/me` et `/api/auth/sign-out`. [`packages/client/src/sync/api.ts`](../packages/client/src/sync/api.ts) dépend des routes de synchronisation de la même API. Ce compte de service Unbound n’est pas le dépôt GitHub privé, et une autorisation GitHub ne remplace pas cette session.

[`apps/web/src/lib/auth/auth.ts`](../apps/web/src/lib/auth/auth.ts) configure Better Auth avec PostgreSQL, Discord pour l’inscription et GitHub comme compte lié. Le serveur a besoin de ses **propres** clients OAuth et secrets Discord/GitHub, d’origines et de redirections cohérentes et d’un token de bot pour les profils. Leurs noms sont déclarés dans `apps/web/src/lib/env.ts`. Copier les sources ne transfère ni ces identifiants, ni les comptes, ni les autorisations de l’amont.

Les synchronisations de rôles du serveur Discord et les signalements automatiques ont également leurs réglages serveur. `CRASH_ISSUES_REPOSITORY` reste par défaut `marioparaschiv/unbound` ; `FIRST_PARTY_REPOSITORY` doit être défini pour activer la publication directe des plugins de première partie. Une Release du fork n’appelle pas ces fonctions de publication amont.

### Traductions, polices, icônes et signalements

[`packages/client/scripts/build/constants.ts`](../packages/client/scripts/build/constants.ts) fixe les traductions de production à **`https://raw.githubusercontent.com/marioparaschiv/unbound/main/i18n`**. [`packages/client/src/i18n/api.ts`](../packages/client/src/i18n/api.ts) télécharge les fichiers par langue. En développement, `I18N_DEV_URL` ou le chemin `/i18n` du serveur local les remplace ; cela ne modifie pas la constante de production.

[`packages/loader/core/src/LoaderFontService.cpp`](../packages/loader/core/src/LoaderFontService.cpp) conserve **`https://unbound.rip`** comme API de secours pour les polices. Le client lui transmet aussi sa cible API dans [`packages/client/src/fonts/manager.ts`](../packages/client/src/fonts/manager.ts). Les fonctions de résolution de polices ne deviennent donc pas autonomes avec une simple archive client.

[`packages/client/src/commands/unbound-icon.ts`](../packages/client/src/commands/unbound-icon.ts) référence **`https://builds.unbound.rip/command-icon.png`**. [`packages/client/src/core/constants.ts`](../packages/client/src/core/constants.ts) conserve le lien **`https://docs.unbound.rip/`**.

[`packages/client/src/core/repository.ts`](../packages/client/src/core/repository.ts), [`packages/client/src/ui/error-fallback.ts`](../packages/client/src/ui/error-fallback.ts) et [`packages/loader/core/include/LoaderToolbox.h`](../packages/loader/core/include/LoaderToolbox.h) gardent des destinations de dépôt/issues **`marioparaschiv/unbound`**. Utilisez manuellement les [issues du fork](https://github.com/jbouzeau7-max/unbound-ios/issues) pour un correctif propre à ce dépôt ; vérifiez la destination de tout bouton intégré.

Enfin, [`.gitmodules`](../.gitmodules) conserve des dépendances Git externes, notamment `castdrian/OpenInDiscord`, `libffi/libffi` et `unbound-app/icon-packs`. Ce sont des dépendances de sources, distinctes d’un backend appartenant au fork. Leurs notices et licences doivent rester conservées.

## Tester sans recréer le site ni le serveur amont

Pour le **client**, reconstruisez les sources et lancez le serveur de développement existant depuis la racine du dépôt :

```bash
bun install
bun run --cwd packages/client dev
```

L’iPhone et l’ordinateur doivent pouvoir se joindre sur un réseau de confiance. L’adresse affichée par le serveur doit être accessible depuis l’iPhone ; `localhost` désigne l’iPhone lui-même. Dans le dossier Documents de l’application, le chargeur stocke ses fichiers sous `Unbound`. Sauvegardez `settings.json` avant d’y changer `loader.update.url`, ou utilisez l’action **Custom Bundle URL** de la toolbox. Le [guide de réglages amont](./developer/loader/settings.mdx) décrit les clés.

Pour les **plugins**, la chaîne reconstruit leurs bundles depuis `packages/plugins`. On peut tester les sorties locales sans publier de catalogue : arrêter Discord, copier le contenu complet du dossier compilé du plugin sous `Unbound/Plugins/<id>/`, avec `manifest.json`, le fichier désigné par `main`, les éventuels bytecodes et fichiers annexes, puis relancer. Vérifiez que le manifeste déclare iOS et fournissez aussi les plugins bibliothèques dont il dépend. [`packages/client/src/addons/write-addon.ts`](../packages/client/src/addons/write-addon.ts) décrit cette disposition ; le [guide iOS du chargeur](./developer/loader/ios.mdx) documente les dossiers.

L’installation **Plugins → + → Install from URL** peut utiliser un manifeste hébergé sur une source de confiance et accessible à l’appareil. Cela nécessite de servir tous ses fichiers avec la disposition attendue, pas simplement de coller l’URL du ZIP de release. La copie locale est la voie qui n’exige pas de nouveau service. Ces possibilités ne republient pas les corrections dans la marketplace amont ; surveillez les mises à jour automatiques et gardez la version de test choisie.

Ce fonctionnement peut rendre le bundle et les plugins testés indépendants des téléchargements amont. **Il ne rend pas toutes les fonctions réseau autonomes** : marketplace, comptes, synchronisation, résolution de polices et traductions de production continuent à utiliser les destinations décrites plus haut, sauf remplacement explicite. Discord lui-même demeure un service externe. Un fonctionnement entièrement hors ligne ou sans aucun contact amont n’est pas garanti.

## Signatures : trois problèmes distincts

La **signature des bundles** utilise Ed25519. [`packages/client/scripts/build/sign.ts`](../packages/client/scripts/build/sign.ts) attend la clé privée `UNBOUND_BUNDLE_SIGNING_KEY`. Le chargeur embarque les clés publiques lues depuis [`packages/loader/core/keys`](../packages/loader/core/keys) ; les clés amont présentes dans les sources ne permettent pas de signer des corrections du fork. Une chaîne de production autonome doit gérer ses propres clés, faire confiance aux bonnes clés dans son chargeur et distribuer manifeste, bundles et signatures par une source adéquate.

[`packages/loader/core/src/LoaderBundleSignature.cpp`](../packages/loader/core/src/LoaderBundleSignature.cpp) et [`packages/loader/core/src/LoaderUpdater.cpp`](../packages/loader/core/src/LoaderUpdater.cpp) prévoient des exemptions pour les sources de développement reconnues. Elles sont destinées aux tests sur réseau de confiance, **pas** à sécuriser un canal de production. Ne contournez pas un échec en activant globalement les bundles non signés ni en supprimant les contrôles de signature.

L’**attestation native** du chargeur est un mécanisme supplémentaire, présent notamment dans [`packages/loader/ios/sources/MachOAttestation.mm`](../packages/loader/ios/sources/MachOAttestation.mm). Le fork ne possède pas la clé privée d’attestation amont. Le workflow le signale dans ses notes : un avertissement d’intégrité peut apparaître et le fonctionnement sur appareil doit être vérifié. N’interprétez pas cet avertissement comme une validation, et ne présentez pas ce build comme attesté par l’amont.

La **signature Apple et le provisionnement** concernent l’application installée sur iOS. Ils nécessitent une identité, un profil et une méthode d’installation appropriés. Ils ne sont fournis ni par les checksums GitHub ni par les clés Ed25519.

L’outillage historique de préparation d’IPA se trouve dans [`packages/loader/tools/build.go`](../packages/loader/tools/build.go) et [`packages/loader/tools/cyan_inputs.go`](../packages/loader/tools/cyan_inputs.go). [`packages/loader/tools/fetch.go`](../packages/loader/tools/fetch.go) référence **`https://ipa.dylib.dev`** et `DKRYPT_API_KEY` pour des sources authentifiées ; certains outils acceptent une IPA locale. Cela ne donne ni droit d’accès au service ni droit de redistribution de Discord, et ces outils ne constituent pas une production d’IPA activée dans les Releases du fork. La source déchiffrée autorisée, les dépendances d’injection et la signature restent des blocages distincts.

## Checklist courte sur un iPhone réel

À exécuter sur une installation autorisée et sauvegardée ; une simulation ou un build macOS ne remplace pas ce test.

- [ ] Relever le modèle, la version iOS, la version/build Discord, le chargeur, le commit client et les versions des plugins. Vérifier la politique courante dans `packages/loader/compat-policy.json` et `minLoaderVersion` dans `packages/client/package.json` ; ne pas supposer que toute version plus récente fonctionne.
- [ ] Sauvegarder le dossier `Unbound`, notamment les réglages et les plugins. Ne pas mélanger plusieurs modifications concurrentes du client Discord.
- [ ] Démarrer sans plugin tiers. Vérifier que la section Unbound s’affiche et que la source du bundle est celle voulue, pas l’amont par défaut.
- [ ] Tester connexion Discord, ouverture d’un salon, envoi d’un message et réglages. Fermer complètement l’application, la rouvrir, puis vérifier un passage en arrière-plan et le retour au premier plan.
- [ ] Activer un seul plugin de confiance. Tester sa fonction, sa désactivation, sa réactivation et la persistance de ses réglages après redémarrage. Refaire le test pour chaque plugin et ses bibliothèques.
- [ ] Tester une panne réseau sans effacer les fichiers : comportement du cache, absence de boucle de crash, puis récupération en ligne. Cela ne valide pas l’usage hors ligne de Discord.
- [ ] Ouvrir la toolbox avec trois doigts maintenus environ une demi-seconde ou une secousse brève. Vérifier **Recovery Mode**, qui redémarre avec les addons désactivés, puis revenir à l’état normal.
- [ ] Vérifier une mise à jour ou un retour à la version de test depuis une source maîtrisée. Attention : **Delete Bundle** supprime aussi l’URL personnalisée et peut rétablir la source amont au prochain lancement ; noter et restaurer l’URL voulue. **Factory Reset** efface aussi les réglages et les addons.
- [ ] Consigner le résultat et les erreurs dans une issue du fork. Expurger tokens, identifiants sensibles et fichiers de signature ; mentionner les fonctions non testées plutôt que de les déclarer corrigées.

## Sécurité des plugins

Un plugin n’est pas isolé du compte ou de l’interface Discord comme une application iOS séparée. Il peut modifier des fonctions JS et solliciter le pont natif selon les capacités disponibles. Consultez le code, la provenance, les domaines réseau, les capacités natives et la permission éventuelle `account-token` avant d’accepter un addon. [`packages/client/src/marketplace/install-uses.ts`](../packages/client/src/marketplace/install-uses.ts) génère des informations de consentement, mais ces informations ne sont pas un audit exhaustif du comportement réel.

Une revue marketplace, une signature valide, un manifeste marqué iOS ou une désactivation automatique après crash ne garantissent pas l’innocuité. Désactiver un plugin ne peut pas annuler une donnée déjà envoyée. N’accordez jamais un secret pour « réparer » un plugin et ne diffusez pas une configuration contenant une session. En cas de doute, ne l’activez pas ; en cas de crash, utilisez Recovery Mode et retirez le plugin suspect après sauvegarde.

## Licence et crédits

Le fork conserve la **GPL-3.0** et le texte intégral de [`LICENSE`](../LICENSE). Les remerciements complets de l’amont sont conservés dans le [README](../README.md#remerciements), y compris les contributions historiques Android. Les composants tiers conservent leurs licences respectives ; rien dans ce guide ne transforme Discord, ses binaires ou les services amont en composants librement redistribuables.
