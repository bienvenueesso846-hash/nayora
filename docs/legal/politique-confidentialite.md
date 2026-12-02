# Politique de confidentialité — NAYORA

> **Document de travail.** Les champs `[À COMPLÉTER : …]` doivent être renseignés
> avant publication. Les engagements marqués ⚠️ **ne sont pas encore tenus par le
> code** : voir `A-COMPLETER.md`. Ne pas publier ce texte avant de les avoir
> soit mis en œuvre, soit retirés.
> Dernière mise à jour : [À COMPLÉTER : date]

## 1. Responsable du traitement

[À COMPLÉTER : raison sociale], [forme juridique] au capital de
[À COMPLÉTER] €, immatriculée sous le numéro SIREN [À COMPLÉTER], dont le siège
social est situé [À COMPLÉTER].

Contact pour toute question relative aux données personnelles :
[À COMPLÉTER : adresse dédiée, par exemple confidentialite@domaine.fr].
Délégué à la protection des données : [À COMPLÉTER : nom et contact, ou
« non désigné — les conditions de l'article 37 du RGPD ne sont pas réunies »].

## 2. Ce que nous traitons, et pourquoi

### 2.1 Compte utilisateur

| Donnée | Finalité | Base légale |
|---|---|---|
| Nom, adresse électronique, mot de passe (haché) | Création et authentification du compte | Exécution du contrat — art. 6.1.b |
| Organisation de rattachement, rôle | Cloisonnement des données entre clients | Exécution du contrat — art. 6.1.b |
| Horodatages de connexion | Sécurité et traçabilité | Intérêt légitime — art. 6.1.f |

Le mot de passe n'est jamais stocké en clair : seule une empreinte
cryptographique irréversible est conservée.

### 2.2 Documents importés et contenus produits

Les fichiers déposés (PDF, Word, Excel, images), le texte qui en est extrait et
les cahiers générés sont traités pour fournir le service demandé — fabrication
de documents feuilletables. Base légale : exécution du contrat.

**Ces documents peuvent contenir des données personnelles de tiers** (salariés,
clients, patients). L'utilisateur qui les importe agit en qualité de responsable
de traitement pour ces données : il lui appartient de disposer d'une base légale
et d'informer les personnes concernées. NAYORA agit alors comme sous-traitant,
au sens de l'article 28 du RGPD.

### 2.3 Mesure d'audience des cahiers publiés

Les cahiers publiés enregistrent des statistiques de consultation. **Aucune
adresse IP n'est conservée** et **aucun cookie de mesure n'est déposé.**

| Donnée | Détail |
|---|---|
| Empreinte de visite | `SHA-256` de l'adresse IP, de l'agent utilisateur, d'un sel journalier et d'un secret serveur. Non réversible, non corrélable d'un jour à l'autre. |
| Agent utilisateur | Conservé tronqué à 400 caractères — donnée pseudonyme, nécessaire à la détection des robots |
| Type d'appareil | mobile / tablette / bureau, déduit de l'agent utilisateur |
| Provenance | page de renvoi, si le navigateur la transmet |
| Événements | consultation, page atteinte, durée, provenance |

Base légale : intérêt légitime (art. 6.1.f) — mesurer l'audience sans identifier
les lecteurs. Un lecteur qui refuse cette mesure peut le signaler à
[À COMPLÉTER : adresse de contact] ; le cahier reste accessible.

### 2.4 Journaux techniques

Les journaux d'exécution de l'hébergeur peuvent contenir des adresses IP et des
messages d'erreur, conservés pour la sécurité et le diagnostic. Base légale :
intérêt légitime. Durée : voir §5.

## 3. Intelligence artificielle

Lorsqu'un document est analysé, **le texte extrait est transmis à un prestataire
de modèle de langage** afin de produire une synthèse et une proposition de mise
en page. Le prestataire ne reçoit pas l'identité de l'utilisateur.

| Prestataire | Rôle | Localisation |
|---|---|---|
| Groq, Inc. | Génération du contenu des cahiers | États-Unis |

Ce transfert hors de l'Union européenne est encadré par les clauses
contractuelles types de la Commission européenne. [À COMPLÉTER : référence du
contrat de sous-traitance signé avec Groq, ou mention du mécanisme retenu.]

⚠️ **Ne transmettez pas de documents dont la communication à un prestataire
situé hors Union européenne serait interdite** par une obligation qui vous lie
(secret professionnel, secret médical, clause contractuelle).

La mise en page — positions, tailles, marges — n'est jamais produite par le
modèle : elle est calculée de façon déterministe par le logiciel.

## 4. Destinataires et sous-traitants

| Sous-traitant | Prestation | Localisation des données |
|---|---|---|
| Vercel Inc. | Hébergement et exécution du service | Fonctions : `cdg1` (Paris) |
| Supabase Inc. | Base de données PostgreSQL, stockage des fichiers | `eu-west-3` (Paris) |
| Groq, Inc. | Génération de contenu par IA | États-Unis (voir §3) |

Ces prestataires agissent sur instruction documentée. Aucune donnée n'est
vendue, louée ou cédée à des fins publicitaires.

## 5. Durées de conservation

| Catégorie | Durée |
|---|---|
| Compte et documents | Pendant la durée de la relation contractuelle |
| Après suppression du compte | ⚠️ 30 jours de quarantaine, puis effacement définitif des fichiers et des lignes |
| Statistiques de consultation | 24 mois, sous forme agrégée ou pseudonyme |
| Journaux techniques | 30 jours |
| Comptabilité et facturation | 10 ans — obligation légale (art. L.123-22 du code de commerce) |

## 6. Vos droits

Vous disposez des droits suivants, exerçables à [À COMPLÉTER : adresse] :

- **accès** — obtenir une copie des données vous concernant ;
- **rectification** — corriger une donnée inexacte ;
- **effacement** — demander la suppression de vos données ;
- **limitation** — geler un traitement contesté ;
- **opposition** — vous opposer à un traitement fondé sur l'intérêt légitime,
  notamment la mesure d'audience ;
- **portabilité** — recevoir vos données dans un format structuré.

Réponse sous un mois, prolongeable de deux mois pour les demandes complexes.
Une pièce justificative d'identité peut être demandée en cas de doute sérieux.

Vous pouvez introduire une réclamation auprès de la **Commission nationale de
l'informatique et des libertés (CNIL)**, 3 place de Fontenoy, TSA 80715,
75334 Paris Cedex 07 — https://www.cnil.fr.

## 7. Cookies

Le service dépose **un seul cookie**, strictement nécessaire à l'authentification
(jeton de session, `HttpOnly`, `SameSite`). Il n'est pas soumis à consentement
au sens de l'article 82 de la loi Informatique et Libertés, étant indispensable
au fonctionnement du service.

**Aucun cookie publicitaire, aucun cookie de mesure d'audience, aucun traceur
tiers.** L'authentification ne fait appel à aucun service externe.

## 8. Sécurité

- chiffrement des échanges en transit (TLS) ;
- isolation des données par organisation, appliquée à deux niveaux : filtrage
  applicatif et **Row Level Security** au niveau du moteur de base de données ;
- mots de passe hachés, jamais réversibles ;
- fichiers servis par URL non devinable, sur un espace dédié par organisation ;
- accès aux secrets restreint au serveur.

Aucun système n'est infaillible. En cas d'incident affectant vos données, vous
serez informé dans les conditions de l'article 34 du RGPD.

## 9. Mineurs

Le service n'est pas destiné aux personnes de moins de 15 ans. Aucune donnée
n'est sciemment collectée auprès de cette tranche d'âge.

## 10. Modifications

Toute évolution substantielle sera notifiée par courrier électronique au moins
30 jours avant son entrée en vigueur. La date de dernière mise à jour figure en
tête du présent document.
