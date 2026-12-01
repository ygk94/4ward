# Décisions sur le contrat

Une entrée par décision technique prise par l'équipe : le contexte, ce qui a été choisi, ce que ça implique, et quand la revoir. Ajouter les nouvelles décisions à la suite, ne jamais réécrire une ancienne : la remplacer par une nouvelle qui la cite.

---

## D1. Pas de provision d'intérêts Safe dans la capacité (pour l'instant)

**Date :** 24/11/2026. **Décidé par :** Hugo. **Lot :** B5 (intérêts Safe plafonnés).

### Contexte

Les LP de la tranche Safe (senior) reçoivent un taux visé de 4,5 % par an. Tant que la trésorerie du pool n'est pas placée, ces intérêts sont pris sur la tranche Dynamic (junior). Avec le temps, ils peuvent faire passer la valeur junior sous le capital réservé aux couvertures ouvertes. Un LP Safe qui retire tout à ce moment-là emporte une partie du capital qui garantit les couvertures, et un règlement perdant pour le pool échoue ensuite (erreur 103). C'est le défaut que B5 corrige.

Deux mécanismes étaient prévus :

1. **Plafonner le retrait Safe** : un LP Safe ne peut retirer que sa part de « capital total − capital réservé ». Les intérêts qui dépassent restent dus et sont versés quand le junior se reconstitue.
2. **Provisionner les intérêts** : la capacité du pool (le capital disponible pour ouvrir des couvertures) retranche d'avance 120 jours d'intérêts Safe, soit environ 1,48 % de ce qui est dû aux LP Safe. Le plafond du point 1 ne jouerait alors presque jamais.

### Décision

On fait le point 1. **On ne fait pas le point 2 pour l'instant.**

### Pourquoi

- **Le point 1 suffit à la sécurité.** Avec le retrait plafonné, le capital qui garantit les couvertures ne peut plus partir : un règlement perdant passe toujours. Les tests du filet (`contracts/pool/src/vault_net/`) le vérifient.
- **Le point 2 coûte aux LP junior qui sortent.** Le contrat calcule le prix de sortie d'une part junior à partir de la capacité. Retrancher la provision de la capacité baisse donc ce prix, même quand aucune couverture n'est ouverte. Un junior qui sort laisserait environ 1,48 % de la créance Safe aux juniors qui restent : par exemple 11 835 USDC pour 800 000 USDC de Safe.
- **Le point 2 ne sert à rien pendant le pilote.** Les dépôts Safe sont fermés au départ (décision T11 du 15/11). Sans part Safe, la provision vaut zéro.
- **Il casserait une vingtaine de tests existants**, sans gain de sécurité.

### Ce que ça implique

- **Un LP Safe peut être servi en retard.** Si les intérêts dépassent ce que le junior peut payer pendant que des couvertures sont ouvertes, sa valeur retirable cesse de monter au lieu de suivre les 4,5 %. Elle rattrape quand le junior se reconstitue (spreads encaissés, couvertures réglées). Rien n'est perdu tant qu'il ne retire pas.
- **Un LP Safe qui retire pendant ce retard abandonne sa part des intérêts non servis au junior.** Les parts Safe restantes gardent leur prix (la créance de chacune ne change pas) ; c'est la valeur junior (capital moins créance Safe) qui récupère la différence entre la créance du sortant et ce qu'il a touché. Ce n'est pas un risque de fonds, mais c'est à dire aux LP Safe. (Corrigé le 25/11 : la première version disait « aux LP Safe restants », ce que le code ne fait pas.)
- **La capacité peut tomber à zéro par le seul effet des intérêts** : plus aucune couverture ne s'ouvre et aucun junior ne peut sortir tant que des couvertures en cours n'ont pas été réglées. Le contrat ne l'affiche plus en négatif : elle reste à zéro.
- **Un dépôt Safe est refusé pendant un retard** (code 118), pour que le nouveau venu n'achète pas au prix plein une part qui vaut moins.
- **À dire à Jia** dans la note des changements, avec le reste de B5.

### Quand la revoir

À la réouverture des dépôts Safe, ou au branchement de la trésorerie placée (phase 4). Si les LP Safe deviennent nombreux, le retard de service sera plus fréquent, et la provision (ou des intérêts payés par la trésorerie plutôt que par le junior) redevient intéressante.

---

## D2. Pas de couverture nouvelle sur un pool réduit à moins de 1 USDC de parts

**Date :** 24/11/2026. **Décidé par :** Hugo. **Lot :** B6 (plancher de parts junior).

### Contexte

B6 interdit qu'un retrait laisse moins de 1 USDC de parts junior (le plancher) tant que du capital est réservé : sinon un attaquant gonfle le prix de la part et le déposant suivant y perd. Mais quand aucun capital n'est réservé, un LP peut légitimement descendre sous le plancher. Une couverture qui s'ouvrirait ensuite remettrait le pool dans la situation que B6 interdit.

### Décision

Tant que le total des parts junior est sous le plancher, `reserve()` refuse toute couverture (101). La lecture `capacity()` reste la valeur brute, pour que la poussière d'un pool sans couverture puisse toujours sortir : elle peut donc afficher de la capacité alors qu'une ouverture échoue. Aucune couverture ne s'ouvre sur un pool réduit à presque rien.

### Ce que ça implique

- Sur un pool vide ou presque, les ouvertures de couverture sont refusées (code 101, capacité insuffisante) jusqu'au prochain dépôt d'au moins 1 USDC.
- Aucun effet sur un pool normal.
- Le déposant suivant peut encore perdre l'arrondi d'une part, quelques centaines de stroops au plus (une fraction de centime) : c'est le coût résiduel accepté du plancher.

---

## D3. Correctifs avant l'audit externe (57 Blockchain)

**Date :** 28/11/2026. **Décidé par :** Hugo (« on fixe d'abord les points critiques et certains des moins critiques »), réglages proposés par la revue du contrat. **Lots :** correctifs d'audit, en partant de la branche de Lancelot (fixing moyenné, taux figés à l'ouverture).

### Décision

| Point | Réglage retenu |
|---|---|
| Mise à jour du code | En deux temps : annonce, puis application après 48 h (5 min dans la version démo). L'admin ou la garde peut annuler. Multisig au mainnet en plus (lot B10). |
| Pause | Bloque aussi `close_early` et `settle_and_pay`. `settle`, `claim` et les retraits restent ouverts : l'argent revient toujours par le règlement à l'échéance. |
| Couvertures très courtes | Durée minimale 1 jour (plancher réglable : 1 h, au-delà de la fenêtre du fixing), détention minimale 1 h avant `close_early`, pas de `close_early` dans les 30 dernières minutes (les relevés du fixing y sont déjà connus). Réglables par l'admin (`set_trading_rules`), prudentes par défaut. La détention minimale et le délai des 30 dernières minutes sont figés à l'ouverture de chaque couverture : l'admin ne peut pas bloquer après coup la sortie des couvertures ouvertes. |
| Fixing moyenné (branche de Lancelot) | Si un saut de plus de 2 % laisse moins de 4 relevés dans la borne, le fixing est la vraie médiane des relevés (moyenne des deux centraux), plus « pas de fixing » : sinon la couverture finissait à P&L nul précisément pendant un mouvement fort. Médiane symétrique : un saut à la hausse et un saut à la baisse pèsent pareil (la médiane basse ignorait une hausse et appliquait une baisse). Juste après l'échéance, on attend le relevé de l'échéance (10 min au plus) avant de calculer sans lui. |
| Version démo | Échéances accélérées (`time_factor` > 1) : ni moyenne ni garde contre un cours aberrant, pour que le crash de la démonstration (saut voulu sur le mock-oracle) se règle au cours unique. Sans effet en production (`time_factor` vaut toujours 1). |
| Cours aberrant | Devis, ouverture et `close_early` refusés (314) si le dernier cours s'écarte de plus de 2 % de la médiane des 30 dernières minutes. Même borne que le fixing moyenné. Un vrai saut est accepté après ~15 min. |
| Week-end | Devis, ouverture et `close_early` refusés (315) du vendredi 21 h au dimanche 22 h UTC : Reflector republie le cours de clôture avec un horodatage neuf (constaté le 28/11/2026 sur testnet). Les jours fériés ne sont pas couverts. Le règlement d'une échéance tombée le week-end se fait au cours de clôture du vendredi. L'admin peut couper la règle pour la démo sur mock-oracle. |
| Frais de sortie | Le spread figé à l'ouverture est prélevé après la borne à ±marge : au-delà du plafond, la sortie paie 2 × marge − frais, plus 2 × marge pile. |
| Lecture tardive du cours | Plus de lecture de l'oracle 12 h après l'échéance : sans cours figé, voie de secours. Avant, le cours lu changeait avec l'heure de l'appel à l'approche de la fin de l'historique. Profondeur mesurée sur Reflector testnet le 28/11 : ~21 h (une mesure plus ancienne donnait ~12 h) ; à revérifier au mainnet. |
| Durée de conservation | Entrées d'une couverture gardées jusqu'à l'échéance + 12 h + 2 jours, au moins 120 jours, au plus le maximum du réseau. |
| `settle_and_pay` | La PME ne signe que des montants fixes (son maximum et sa date limite) ; le contrat fait l'échange avec une autorisation limitée au montant exact du devis, vérifie ses soldes ensuite (223) et rend le reste. |
| Déploiement | Le constructeur refuse un USDC sans 7 décimales (406) et un spread au-delà de 5 % ; adresses USDC et oracle lisibles (`usdc()`, `oracle()`). |

### Écarts assumés par rapport à la liste de correctifs du 25/11

- Âge maximal du cours à l'ouverture : laissé à 600 s. La durée minimale, la détention minimale et la garde à 2 % couvrent l'arbitrage de latence.
- Bornes sur les changements de taux : non faites. La sortie anticipée utilise les taux figés à l'ouverture ; reste la variante côté ouverture (taux faussés au moment d'ouvrir), couverte par la confiance dans l'admin et le multisig.
- La pause ne bloque pas `settle` ni `record_fixing`, qui lisent l'oracle : bloquer le règlement retiendrait l'argent des PME, et le cours d'échéance est protégé par la moyenne et sa borne.
- Appels à l'oracle qui renvoient un code au lieu de planter : seulement dans la moyenne et la garde du cours du moment (`try_price`) ; `lastprice` et le repli sur cours unique plantent encore sur un oracle en panne.
- La garde peut maintenant suspendre `close_early` et `settle_and_pay` (avant, « on ne bloque jamais les sorties ») : l'argent revient toujours par `settle` à l'échéance. À réévaluer dans le dossier (TM-36).

### Ce qui reste ouvert

- Dépôt opportuniste entre l'échéance et le règlement (lot B3, OD-21) : **fait** avec une liste bornée des échéances ouvertes, pas une durée minimale de détention des LPs. Le vault tient les couples (échéance, id) des couvertures ouvertes, triés, au plus 100 (au-delà, ouverture refusée en 121) ; un dépôt junior ou senior est refusé (113) tant qu'une couverture échue n'est pas réglée, les retraits restent ouverts. Une couverture sans cours ne bloque que pendant l'heure de grâce : après, le cours est constaté absent et elle attend `settle_fallback` sans bloquer. Un cours figé ou lisible bloque jusqu'au règlement. Limites connues : un dépôt une seconde avant l'échéance passe. Le cours de règlement est pris sur les ~30 minutes avant l'échéance : à ce moment-là il est presque connu, donc le déposant peut encore capter une part du gain. B3 ferme la fenêtre après l'échéance, pas celle juste avant (la fermer demanderait de refuser les dépôts pendant la fenêtre du fixing, ou une durée minimale de détention) ; une couverture ouverte avant la mise à jour du code n'est pas dans la liste et ne bloque pas (sans objet, le testnet est redéployé). Autre limite : chaque couverture bloque les dépôts de son échéance à son règlement (~10 min avec le robot) ; à gros volume, ces fenêtres se recouvrent et les dépôts deviennent rares, d'où le refus d'étendre le blocage aux 30 minutes avant l'échéance (avec 100 couvertures, les dépôts seraient fermés en permanence). **Correctif prévu, après l'audit (Lancelot) : dépôt en deux temps.** Le LP passe un ordre de dépôt (son USDC est mis de côté, annulable) ; l'ordre s'exécute au moment opportun, quand aucune couverture n'est dans la fenêtre du fixing ou en attente de règlement, au prix de ce moment-là. Plus de blocage, et la fenêtre avant l'échéance est fermée aussi : le déposant achète au prix d'après le règlement.
- Robot unique, expiration des flux de l'oracle, sécurité du front : hors contrat, plans dans le dossier d'audit.
- Confiance dans l'admin au-delà du code : les réglages (taux, spread, routes de paiement, règles de négociation pour les nouvelles couvertures) s'appliquent sans délai. Une route de paiement malveillante (faux routeur) pourrait prendre jusqu'au maximum signé d'une PME qui paie son fournisseur. Multisig au mainnet (B10) ; un délai sur les routes reste possible.
- Couvertures de plus de ~180 jours au mainnet : la durée de conservation est bornée par le maximum du réseau, les entrées sont alors archivées avant l'échéance et restaurées automatiquement au règlement (frais de restauration pour le robot). Borner la durée maximale du pilote en dessous.
