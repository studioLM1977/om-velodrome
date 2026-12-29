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

## Prochaines évolutions proposées

1. **Fiabiliser le jour de match.** Tester le fournisseur choisi avant, pendant et après une rencontre. Vérifier le délai réel entre un but et son affichage, le passage du compte à rebours au direct et les quotas. Aujourd’hui, une page ouverte avant le coup d’envoi peut nécessiter un rafraîchissement pour détecter le début du match. C’est la priorité avant toute promesse d’alerte immédiate.
2. **Proposer un mode sans spoiler.** Masquer le score, les buteurs et les indicateurs qui révèlent le résultat sur l’accueil, le calendrier, la recherche et la fiche. Prévoir un bouton « Révéler le score » par match. Conserver la préférence sur l’appareil.
3. **Créer un espace « Mon OM ».** Épingler des joueurs, suivre leur temps de jeu, choisir ses compétitions et retrouver ses favoris sans créer de compte. Mesurer l’intérêt avant d’ajouter une synchronisation.
4. **Ajouter des alertes à la carte.** Commencer par les compositions et le coup d’envoi. Prévoir un serveur d’envoi, un consentement explicite et un désabonnement facile. Désactiver les alertes de score en mode sans spoiler.

## Vérifications et limites

- 44 tests unitaires avec Vitest. Vérification TypeScript et compilation Next.js. ESLint signale cinq avertissements existants liés aux images HTML.
- Contrôles dans Chromium avec des largeurs de 320, 390, 768, 1024 et 1440 pixels. Parcours des six rubriques et des fiches de joueur et de match, thèmes, filtres, recherche, export iCalendar, changement de saison et réouverture de l’accueil hors connexion après mise en cache.
- Les données de démonstration sont fictives et couvrent des saisons prédéfinies. Le mode hors connexion dépend des contenus déjà téléchargés. L’installation sur iOS et Android physiques et les scores avec clés API restent à vérifier.
- Pour conserver une courbe historique de classement, il faudra une source fournissant les positions par journée ou les résultats et décisions disciplinaires de toutes les équipes.

## Reproduire les contrôles

Avec Node.js 24 et le fichier de verrouillage fourni, exécuter `npm ci --legacy-peer-deps`, puis `npm run typecheck`, `npm test`, `npm run lint`, `npm run build` et `npm run start`. Les clés de fournisseur sont facultatives pour la démonstration et restent exclusivement côté serveur.
