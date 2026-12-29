# OM Vélodrome · Audit et propositions

Base examinée sur GitHub : `studioLM1977/om-velodrome`, révision `b0cf1f4`. La vérification porte sur le code et sur la version de production compilée localement avec les données de démonstration. Elle ne mesure ni les délais des fournisseurs en conditions réelles ni les usages des supporters.

## Ce qui change pour le supporter

| Priorité | Constat | Correction livrée |
| --- | --- | --- |
| Haute | Une formule estimait le rang historique à partir des seuls points de l’OM. | Le graphique affiche les points gagnés sur le terrain, hors sanctions. Le classement actuel reste dans sa rubrique. Le champ API `rankEvolution[].rank` devient nullable. |
| Haute | En cas de panne partielle, l’accueil pouvait associer des matchs réels à des classements ou des joueurs fictifs. | Contrôle de la source et de la saison avant de combiner les données. Les éléments manquants sont signalés. |
| Haute | Les matchs reportés pouvaient déclencher un compte à rebours. La forme par compétition perdait les rencontres plus anciennes. | Les reports restent dans le calendrier général. L’accueil privilégie le direct puis les rencontres à venir. Chaque compétition dispose de ses dix derniers résultats si disponibles. |
| Haute | Sur téléphone, les points du classement se trouvaient à droite de l’écran et le calendrier mensuel dépassait la largeur disponible. | Vue compacte et vue détaillée au choix. Mois sur sept colonnes et raccourci vers le prochain match. |
| Moyenne | La saison, le lieu et l’heure étaient répétés, avec peu de hiérarchie. | Heure ou score au centre, accès direct à la fiche, au partage et à l’agenda. Le panorama du stade est une illustration générée et compressée en WebP. |
| Moyenne | Après une recherche en erreur, un ancien résultat pouvait rester sélectionnable. | Annulation des demandes précédentes, message d’erreur, saisie sans accents, sigles des équipes, flèches et Entrée. |
| Moyenne | Chaque changement de filtre du calendrier déclenchait une requête. Après une actualisation, les autres rubriques pouvaient aussi contourner leur cache. | Filtres locaux, chargement commun aux huit pages et annulation des requêtes obsolètes. Les matchs identifiés en direct ont un cache serveur de 60 secondes. |

## V2 · Suivre son OM

- **Mon OM** regroupe les joueurs favoris, les pronostics et les réglages. Les favoris et pronostics sont séparés par saison et par fournisseur. Ils restent dans le navigateur. Le pronostic est modifiable jusqu’au coup d’envoi prévu.
- **Mode sans spoiler** masque les scores et les indices sur l’accueil, dans la recherche et le calendrier. Les écrans contenant des résultats s’ouvrent après confirmation. Les alertes sont suspendues.
- **Fiche de match** propose le terrain interactif, les événements dans les deux sens de lecture, les statistiques comparées et les confrontations. La diffusion dépend du [calendrier officiel](https://www.om.fr/fr/equipe/hommes/calendrier). Seule une correspondance des deux clubs et de l’horaire déclenche l’affichage des chaînes. La démo indique « Chaîne à confirmer ».
- **Alertes** de coup d’envoi et de but sur l’accueil ou la fiche au premier plan. Alerte de composition sur la fiche. Les notifications système nécessitent l’accord de l’utilisateur et un navigateur compatible. Les alertes dépendent du fournisseur et de la fréquence d’actualisation.
- **Club et actualités** proposent quatre parcours historiques autour de 1972, 1993, 2010 et 2018, les légendes, le palmarès et un filtre Mercato sur les dernières publications du club.

## Jour de match et correction du calendrier

Le 29 décembre 2026, le flux football-data de l’application contenait 34 matchs de Ligue 1. Le [calendrier masculin de l’OM](https://www.om.fr/fr/equipe/hommes/calendrier) et les [résultats du club](https://www.om.fr/fr/equipe/hommes/resultats) permettaient de vérifier 44 rencontres de compétition, dont huit en Ligue Europa et deux en Coupe de France. Les six amicaux de préparation sont exclus. Les 14 dates provisoires sont indiquées à confirmer et exclues de l’agenda. Les 30 autres rencontres sont exportables.

L’accueil, les fiches, la recherche, la grille mensuelle et les exports reposent sur le même calendrier. Le serveur tente d’actualiser les données de l’OM et conserve les identifiants et les statuts en direct du fournisseur. En cas de panne, il peut utiliser la copie datée d’OM.fr de 2026-2027. Une saison indisponible ne doit pas être remplacée par une saison inventée. Le calendrier fictif reste accessible aux développeurs avec `FOOTBALL_PROVIDER=demo`.

Le mode tribune permet de suivre le score et de parcourir les buts publiés par le club. Les notifications en arrière-plan sont implémentées et nécessitent une [configuration serveur](NOTIFICATIONS.md). Les essais ont utilisé un abonnement simulé, une base SQLite locale et un événement Web Push simulé dans Chromium, y compris après fermeture de l’onglet.

## Priorités avant diffusion publique

1. **Tester un match réel.** Contrôler le onze, les chaînes, le passage au direct, le délai d’affichage des buts et les quotas du fournisseur. Vérifier les droits de diffusion des photos, écussons et données.
2. **Tester sur téléphone physique.** Vérifier l’installation, la reprise après mise en veille, le contraste en plein soleil et la lecture avec VoiceOver et TalkBack.
3. **Activer les alertes en arrière-plan.** Configurer le stockage, Web Push et le planificateur, puis valider la livraison sur un téléphone physique.

## Vérifications et limites

- 60 tests automatisés avec Vitest. Vérification TypeScript et compilation Next.js. ESLint signale cinq avertissements existants liés aux images HTML.
- Contrôles dans Chromium avec des largeurs de 320, 390, 768, 1024 et 1440 pixels. Parcours des rubriques et des fiches de joueur et de match, thèmes, filtres, recherche, export iCalendar, changement de saison et réouverture de l’accueil hors connexion après mise en cache. Parcours complémentaires de Mon OM, du terrain interactif et des archives, avec contrôle de la persistance des préférences.
- Les données de démonstration sont fictives et couvrent des saisons prédéfinies. Le mode hors connexion dépend des contenus déjà téléchargés. L’installation sur iOS et Android physiques et les scores avec clés API restent à vérifier.
- Pour conserver une courbe historique de classement, il faudra une source fournissant les positions par journée ou les résultats et décisions disciplinaires de toutes les équipes.

## Sources visuelles de la démonstration

Les portraits de 19 joueurs sur 23 sont référencés auprès de l’OM (Sanity), d’ESPN et de Wikimedia Commons. Les autres cartes affichent le numéro et les initiales. Les écussons d’équipes adverses proviennent notamment d’API-Sports. Les images distantes dépendent de la disponibilité de ces services. Les photos ci-dessous sont affichées dans un cadre carré, avec les crédits également accessibles sur la fiche du joueur.

- [Lirola](https://commons.wikimedia.org/wiki/File:Lens_-_Marseille_%2803-02-2021%29_39.jpg) · Supporterhéninois · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)
- [Rabiot](https://commons.wikimedia.org/wiki/File:Adrien_Rabiot_France_v_Senegal_16_June_2026-371_%28cropped%29.jpg) · Bryan Berlin · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)
- [Brassier](https://commons.wikimedia.org/wiki/File:Brassier_asse_om_2425.png) · Paté kroute · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)
- [Merlin](https://commons.wikimedia.org/wiki/File:Merlin_asse_om_2425_cdf.png) · Paté kroute · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)
- [Balerdi](https://commons.wikimedia.org/wiki/File:Balerdi_asse_om_2425.png) · Paté kroute · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)
- [Nadir](https://commons.wikimedia.org/wiki/File:Nadir_asse_om_2425.png) · Paté kroute · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)
- [Rongier](https://commons.wikimedia.org/wiki/File:Rongier_asse_om_2425.png) · Paté kroute · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)
- [Greenwood](https://commons.wikimedia.org/wiki/File:Mason_Greenwood_Fenerbah%C3%A7e_20260717_%281%29_%28cropped%29.jpg) · Zafer · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

## Reproduire les contrôles

Avec Node.js 24 et le fichier de verrouillage fourni, exécuter `npm ci --legacy-peer-deps`, puis `npm run typecheck`, `npm test`, `npm run lint`, `npm run build` et `npm run start`. Les clés de fournisseur sont facultatives pour la démonstration et restent exclusivement côté serveur.
