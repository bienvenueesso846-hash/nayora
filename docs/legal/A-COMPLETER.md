# Avant publication — ce qui manque

Liste des points à traiter pour que les deux textes soient exacts. Un document
juridique qui promet plus que ce que le code fait est pire qu'une absence de
document : il constitue une déclaration inexacte, opposable.

## 1. Informations d'identité — à fournir

Aucune n'a été inventée. À renseigner dans les deux fichiers :

- [ ] Raison sociale, forme juridique, capital social
- [ ] Siège social complet
- [ ] Numéro SIREN et RCS
- [ ] Numéro de TVA intracommunautaire
- [ ] Nom du directeur de la publication
- [ ] Adresse électronique de contact et adresse dédiée aux demandes RGPD
- [ ] Désignation (ou non) d'un délégué à la protection des données
- [ ] Médiateur de la consommation, si la clientèle n'est pas exclusivement
      professionnelle
- [ ] Juridiction compétente en cas de litige

## 2. Promesses du texte que le code ne tient pas

### ⚠️ Effacement à 30 jours

Le texte annonce une quarantaine de 30 jours puis un effacement définitif. Dans
les faits :

- aucune route ne permet de supprimer une organisation ;
- `purgeOrganization` n'existe pas ;
- la cascade SQL supprimerait les lignes, **pas les fichiers du bucket**, qui
  resteraient orphelins et facturés.

Soit on implémente la purge (service + tâche planifiée), soit on retire la
promesse. Ne pas publier en l'état.

### ⚠️ Conservation des statistiques à 24 mois

Aucune tâche d'agrégation ni de purge n'existe pour `analytics_sessions` et
`analytics_events`. Les lignes s'accumulent indéfiniment.

### ⚠️ Droit d'opposition à la mesure d'audience

Le texte indique qu'un lecteur peut s'y opposer par courriel. Aucun mécanisme
technique n'existe : le traitement serait manuel, sur demande. C'est défendable
pour un volume faible, à condition de tenir le délai d'un mois.

### ⚠️ Journaux à 30 jours

La durée de rétention des journaux dépend du plan Vercel souscrit. À vérifier
dans la console, puis ajuster le texte ou le réglage.

## 3. Contrats de sous-traitance

- [ ] Accepter ou signer le DPA de **Vercel** (https://vercel.com/legal/dpa)
- [ ] Accepter ou signer le DPA de **Supabase** (https://supabase.com/legal/dpa)
- [ ] Signer le DPA de **Groq** et vérifier le mécanisme de transfert
      (clauses contractuelles types) — le texte le mentionne sans référence
- [ ] Consigner la région d'hébergement retenue : Vercel `cdg1`, Supabase
      `eu-west-3`. Les deux sont déjà en Europe, c'est un argument à conserver.

## 4. Pages à créer dans l'application

Les deux documents existent en Markdown mais **aucune route ne les sert** :

- [ ] `/mentions-legales`
- [ ] `/confidentialite`
- [ ] Liens de pied de page sur la page d'accueil, la connexion et le lecteur public

## 5. Points à trancher

- **Public professionnel ou mixte ?** La médiation de la consommation ne
  s'applique qu'aux consommateurs. Si NAYORA vend à des entrepreneurs
  individuels, elle s'applique.
- **Documents contenant des données de santé.** Si un cabinet médical importe
  des documents, la qualification change (article 9 du RGPD) et l'hébergement
  HDS devient requis. À exclure explicitement dans les CGU si ce n'est pas
  l'objectif.
- **Transfert vers Groq.** C'est le point le plus exposé du dispositif : du
  texte de documents part aux États-Unis. Certains clients (secteur public,
  professions réglementées) l'interdiront. Une option « analyse sans appel
  externe » ou un fournisseur européen lèverait ce frein.
