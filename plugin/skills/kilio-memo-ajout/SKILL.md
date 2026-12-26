---
name: kilio-memo-ajout
description: "Ajouter ou corriger une fiche du module Mémo de Kilio (les choses que l'utilisateur n'arrive jamais à retenir : posologies selon le poids, dosages enfant, chiffres, règles) depuis le chat, en écrivant en base via Supabase. Utiliser quand l'utilisateur dit « ajoute ça à mon mémo », « retiens ça », « je ne me souviens jamais de… », « mets la posologie de X dans le mémo », « corrige la fiche X », ou dicte une chose à retrouver plus tard."
metadata:
  origin: kilio
---

# Fiches Mémo (Kilio)

Écrit directement dans la table `memo_fiches` via le serveur MCP Supabase
(`mcp__Supabase__execute_sql`, projet `kilio`, `project_id = "vsmtkopkqasrdnjceegp"` ; s'il est
introuvable avec `mcp__Supabase__list_projects`, demander). Aucun code, aucun commit : seulement
des données. Les fiches se lisent dans l'app, module « Mémo » (menu « Plus »).

## Règles de fond (santé)

1. **Ne jamais inventer une dose.** Soit l'utilisateur la dicte, soit elle vient d'une source
   officielle lue pendant la conversation (HAS, BDPM `base-donnees-publique.medicaments.gouv.fr`,
   ANSM). Sinon, le dire et ne pas écrire le chiffre.
2. L'app n'affiche **ni avertissement ni source** : une dose écrite paraît sûre. Ce que Claude
   apporte depuis une source : `a_verifier = true`, `source_libelle`, `source_url`, et le dire
   clairement dans la réponse (chiffre et source, à relire). Ce que l'utilisateur dicte :
   `a_verifier = false`, mot pour mot, sans complément.
3. Compléter la fiche existante plutôt que créer un doublon. Ne supprimer une fiche que sur
   demande explicite.

## Table

`memo_fiches` : `titre` (requis, 120 car.), `marque` (sous le titre sur la touche de l'accueil, trouvable
par la recherche : « Augmentin », « Doliprane : sirop, suppo » ; vide si inconnue, ne pas deviner), `categorie` (texte libre : réutiliser une catégorie
existante), `contenu` (texte libre), `lignes` (jsonb, tableau par poids), `concentrations`
(jsonb), `questions` (jsonb), `source_libelle`, `source_url` (http ou vide), `a_verifier`.

Chaque élément de `lignes` porte **tous** ces champs (`null` pour un nombre inutile) :

```json
{"id":"l1","libelle":"Angine","poids_min":null,"poids_max":null,"type":"par_kg","dose":"",
 "dose_mg":null,"mg_par_kg":50,"mg_par_kg_max":null,"base":"jour","prises_par_jour":2,
 "max_mg_prise":null,"max_mg_jour":2000,"note":"6 jours"}
```

- `type: "par_kg"` : `mg_par_kg` requis ; `base` = `"jour"` (mg/kg/j, divisé par
  `prises_par_jour`) ou `"prise"`. `mg_par_kg_max` pour une fourchette.
- `type: "fixe"` : `dose` requis (« 1 suppositoire de 150 mg ») ; `dose_mg` = mg d'une prise ;
  `prises_par_jour` = maximum de prises.
- `poids_min` / `poids_max` en kg, bornes incluses.
- `id` unique dans la fiche et **stable** : la progression de révision y est attachée. Ne pas
  renuméroter les lignes existantes.

`concentrations` : `[{"nom":"Sirop 2,4 %","mg":120,"ml":5,"pour":"Sirop"}]`, pour afficher la dose
en mL. `pour` = le `libelle` exact des lignes concernées ; sans `pour`, la présentation s'applique à
toutes les lignes. N'inscrire qu'une présentation vérifiée.

## Ce que l'app affiche

Une fiche à lignes : on tape le poids, puis on touche un bouton. **Un bouton par `libelle`
distinct** (« Sirop », « Suppo », « Angine (dès 3 ans) » : la parenthèse s'affiche en petit sous le
nom). Plusieurs lignes au même `libelle` = tranches de poids (deux qui se chevauchent donnent deux
dosages au choix). Sous la dose : prises par jour, puis `note` (durée ou intervalle, court, sans
commentaire). `contenu` d'une fiche à lignes **n'est pas affiché** : ce qui doit se voir va dans
`libelle` ou `note`. Une substance = une fiche (une seule « Paracétamol enfant » pour ses formes).

`questions` : `[{"id":"q1","question":"…","reponse":"…"}]`. Les lignes du tableau deviennent
des cartes de révision toutes seules ; `questions` sert aux fiches en texte.

## Déroulé

```sql
select id, titre, marque, categorie, a_verifier, lignes, concentrations, questions, contenu
from memo_fiches
where titre ilike '%<mot-clé>%' or marque ilike '%<mot-clé>%' or contenu ilike '%<mot-clé>%';
```

Puis insérer ou mettre à jour (échapper les apostrophes en les doublant, ou `$j$…$j$`) :

```sql
insert into memo_fiches (titre, marque, categorie, contenu, lignes, concentrations, questions,
  source_libelle, source_url, a_verifier)
values ('<titre>', '<marque>', '<catégorie>', '<texte>', $j$[…]$j$::jsonb, $j$[…]$j$::jsonb,
  $j$[…]$j$::jsonb, '<source>', '<url>', false)
returning id;

update memo_fiches set …, updated_at = now() where id = '<id>';
```

Répondre en une à trois phrases : la fiche créée ou modifiée, ce qui a été écrit, et, pour un
chiffre venu d'une source, la source à relire.
