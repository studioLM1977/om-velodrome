# Alertes de match et mode tribune

Le bouton **Mode tribune** ouvre le tableau de bord du match. Le compte à rebours laisse place au direct lorsque le fournisseur le signale. Les temps forts se lisent action par action ou automatiquement. Quand le détail des buts ne correspond pas au résultat officiel, seul le score final est repris pendant la lecture.

## Notifications en arrière-plan

Les bandeaux sur l’accueil et la fiche fonctionnent indépendamment de Web Push. Dans **Mon OM**, les notifications hors application nécessitent HTTPS, un navigateur compatible, un abonnement explicite et un suivi actif côté serveur. Sur iPhone et iPad, ouvrir l’application depuis l’écran d’accueil sur iOS ou iPadOS 16.4 ou ultérieur.

1. Prévoir une base libSQL persistante dédiée à l’environnement cible. Sur Vercel, utiliser une URL distante et un jeton. L’application initialise les tables `devices` et `monitor` au premier appel. En local, `file:om-push.db` convient sur disque persistant.
2. Générer une paire VAPID une seule fois dans un terminal confidentiel avec `npx --no-install web-push generate-vapid-keys`. Conserver cette paire stable. Générer séparément le secret du planificateur avec `openssl rand -hex 32`.
3. Définir les variables ci-dessous côté serveur, sans préfixe public. Redéployer la version choisie après configuration. Séparer les bases et les secrets de prévisualisation et de production.
4. Sur une machine fonctionnant en continu avec Node.js 24, exécuter `npm run push:watch` avec uniquement `OM_PUSH_ORIGIN` et `CRON_SECRET` dans son environnement applicatif. Une alternative consiste à exécuter `node scripts/push-poll.mjs` chaque minute depuis un ordonnanceur externe. Le plan Hobby de Vercel ne prend pas en charge cette fréquence par Vercel Cron. Ne pas multiplier les planificateurs.
5. Le planificateur appelle `GET /api/om/push/dispatch` avec l’en-tête `Authorization: Bearer <CRON_SECRET>`. La clé publique devient disponible dans `GET /api/om/push` après un passage réussi du planificateur. Elle est masquée après trois minutes sans passage. Aucun envoi en mode démo.
6. Sur un appareil de test, sélectionner les alertes, activer les notifications dans **Mon OM**, puis fermer l’application avant une rencontre. Vérifier la réception, l’ouverture de la fiche, le mode sans spoiler et la désactivation. Contrôler la consommation du fournisseur avant de généraliser.

| Variable | Valeur |
| --- | --- |
| OM_PUSH_DB_URL | URL libSQL ou HTTPS de la base |
| OM_PUSH_DB_TOKEN | Jeton de lecture et écriture |
| OM_PUSH_CONTACT | Contact VAPID, par exemple `mailto:contact@example.org` |
| OM_PUSH_PUBLIC_KEY, OM_PUSH_PRIVATE_KEY | Paire de clés VAPID |
| CRON_SECRET | Secret partagé avec le planificateur, au moins 32 caractères |
| OM_PUSH_ORIGIN | Sur le planificateur uniquement, origine HTTPS de l’application |
| FOOTBALL_DATA_API_KEY ou FOOTBALL_API_KEY | Clé d’un fournisseur couvrant la saison actuelle |

## Données et limites

- Le serveur conserve l’adresse de livraison, les clés d’abonnement du navigateur et les catégories choisies. Les favoris et pronostics restent locaux. L’abonnement expire après 90 jours sans synchronisation. Les entrées expirées sont purgées au prochain contrôle. Les réponses 404 et 410 entraînent la suppression de l’abonnement.
- Le mode sans spoiler retire l’abonnement de la liste des destinataires lors de la synchronisation et filtre localement les notifications en attente. En cas de coupure, rouvrir Mon OM une fois en ligne. Une désactivation révoque également l’abonnement du navigateur.
- Les scores sont contrôlés toutes les minutes autour du coup d’envoi, toutes les cinq minutes dans les 75 minutes précédentes et jusqu’à une heure entre les rencontres. Le délai réel dépend de la source, du réseau et du système mobile. La composition requiert une source qui fournit les onze titulaires. Les quotas gratuits peuvent être insuffisants.
- La première observation sert de référence. Une interruption supérieure à six minutes réinitialise cette référence. La diffusion se fait par lots de 16 appareils et sans renvoi automatique après échec. Avant un déploiement à grande échelle, dimensionner le traitement, mettre en place une file de livraison et limiter le débit des inscriptions.
