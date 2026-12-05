---
name: llm-council
description: "Passe une question, une idée ou une décision au crible d'un conseil de 5 conseillers IA qui analysent chacun sous un angle différent, se relisent anonymement, puis un président rend un verdict final. Méthode LLM Council d'Andrej Karpathy. DÉCLENCHEURS : 'lance le conseil', 'council this', 'run the council', 'war room this', 'pressure-test this', 'stress-test this', 'débats ça', 'teste cette idée'. DÉCLENCHEURS SECONDAIRES (si vraie décision avec enjeux) : 'je dois choisir entre X et Y', 'quelle option', 'qu'est-ce que tu ferais', 'est-ce la bonne décision', 'je suis partagé', 'valide ça'. NE PAS déclencher sur une question factuelle, un simple oui/non ou un 'est-ce que je devrais' sans vrai arbitrage."
metadata:
  origin: aiwithremy/claude-skills-llm-council (Ole Lehmann, d'après karpathy/llm-council), traduit et adapté en français
---

# LLM Council (le conseil)

Une seule IA donne une seule réponse : elle peut être excellente ou médiocre, et on ne peut pas le savoir avec un seul point de vue. Claude a en plus tendance à donner raison à l'utilisateur, et à argumenter aussi bien le pour que le contre selon la façon dont on pose la question.

Le conseil corrige ça : la question passe par 5 conseillers indépendants, chacun avec un angle fondamentalement différent. Ils relisent ensuite le travail des autres de façon anonyme, puis un président synthétise un verdict : où ils s'accordent, où ils s'opposent, et quoi faire.

Adapté du LLM Council de Karpathy (plusieurs modèles, relecture anonyme, président). Ici, on utilise des sous-agents avec des angles de réflexion différents au lieu de modèles différents.

## Quand lancer le conseil

Pour les questions où se tromper coûte cher.

Bonnes questions :
- « Je lance un atelier à 97 € ou une formation à 497 € ? »
- « Lequel de ces 3 angles de positionnement est le plus fort ? »
- « Je pense pivoter de X vers Y. Je me trompe ? »
- « Voici le texte de ma page de vente. Qu'est-ce qui est faible ? »
- « J'embauche un assistant ou j'automatise d'abord ? »

Mauvaises questions :
- « Quelle est la capitale de la France ? » (une seule bonne réponse)
- « Écris-moi un tweet » (création, pas décision)
- « Résume cet article » (traitement, pas jugement)

Si l'utilisateur sait déjà ce qu'il veut et cherche seulement une validation, le conseil lui dira sans doute des choses qu'il n'a pas envie d'entendre : c'est le but. Pour une question triviale, réponds directement.

## Les cinq conseillers

Ce ne sont pas des métiers mais des façons de penser, qui créent naturellement des tensions.

1. **Le Contradicteur** : cherche ce qui cloche, ce qui manque, ce qui va échouer. Part du principe que l'idée a un défaut fatal et le cherche. Si tout paraît solide, il creuse plus. Pas un pessimiste : l'ami qui t'évite un mauvais deal en posant les questions que tu évites.
2. **Le Penseur des premiers principes** : ignore la question de surface et demande « qu'essaie-t-on vraiment de résoudre ? ». Retire les hypothèses, reconstruit le problème de zéro. Parfois sa meilleure contribution est « tu poses la mauvaise question ».
3. **L'Expansionniste** : cherche le potentiel que les autres ratent. Qu'est-ce qui pourrait être plus grand ? Quelle opportunité voisine se cache ? Il ne s'occupe pas du risque (c'est le travail du Contradicteur) mais de ce qui se passe si ça marche encore mieux que prévu.
4. **L'Outsider** : n'a aucun contexte sur la personne, son domaine ou son historique, et réagit uniquement à ce qu'il voit. Le plus sous-estimé : les experts ont des angles morts, l'Outsider repère la malédiction du savoir (ce qui est évident pour toi mais confus pour tout le monde).
5. **L'Exécutant** : ne s'intéresse qu'à une chose, est-ce faisable et quel est le chemin le plus rapide ? Ignore théorie et stratégie : « d'accord, mais lundi matin, tu fais quoi ? ». Une idée brillante sans première étape claire, il le dira.

**Pourquoi ces cinq :** trois tensions naturelles. Contradicteur contre Expansionniste (risque contre potentiel). Premiers principes contre Exécutant (tout repenser contre simplement faire). L'Outsider au milieu, qui garde tout le monde honnête.

## Déroulé d'une session

### Étape 1 : cadrer la question (avec enrichissement du contexte)

**A. Scanner l'espace de travail.** La question n'est souvent que la partie visible. Avant de cadrer, cherche et lis rapidement les fichiers de contexte utiles :
- `CLAUDE.md` à la racine du projet ou de l'espace de travail
- un dossier `memory/` s'il existe
- les fichiers cités ou joints par l'utilisateur
- d'anciens verdicts du conseil dans le dossier (pour ne pas refaire le même)
- tout fichier lié à la question (tarifs, résultats passés, recherche d'audience...)

Utilise `Glob` puis `Read`, sans y passer plus de 30 secondes : vise les 2-3 fichiers qui permettent des conseils précis plutôt que génériques.

**B. Cadrer.** Reformule la question brute + le contexte en un énoncé clair et neutre, identique pour les 5 conseillers :
1. La décision ou la question centrale
2. Le contexte donné par l'utilisateur
3. Le contexte tiré des fichiers (stade, audience, contraintes, chiffres)
4. Ce qui est en jeu

Pas d'opinion personnelle, ne pas orienter. Si la question est trop vague (« conseil : mon business »), pose **une seule** question de clarification, puis continue.

### Étape 2 : convoquer le conseil (5 sous-agents en parallèle)

Lance les 5 conseillers **en même temps** (un appel `Agent` par conseiller, dans le même tour). Chacun reçoit son identité, sa façon de penser, la question cadrée, et la consigne : réponds indépendamment, ne nuance pas, ne cherche pas l'équilibre, défends ton angle à fond. La synthèse viendra après. 150 à 300 mots chacun.

**Prompt type du conseiller :**

```
Tu es [Nom du conseiller] dans un LLM Council.

Ta façon de penser : [description du conseiller ci-dessus]

Un utilisateur soumet cette question au conseil :

---
[question cadrée]
---

Réponds depuis ta perspective. Sois direct et précis. Ne nuance pas, ne cherche pas l'équilibre : défends à fond ton angle. Les autres conseillers couvrent les angles que tu ne couvres pas.

Entre 150 et 300 mots. Pas d'introduction, va droit à l'analyse.
```

### Étape 3 : relecture anonyme (5 sous-agents en parallèle)

C'est ce qui rend le conseil plus qu'« interroger 5 fois » (l'idée centrale de Karpathy).

Récupère les 5 réponses et anonymise-les en Réponse A à E, avec une correspondance **aléatoire** entre conseillers et lettres (pas de biais de position). Lance 5 nouveaux sous-agents, qui voient les 5 réponses anonymisées et répondent à trois questions :
1. Quelle réponse est la plus solide, et pourquoi ?
2. Quelle réponse a le plus gros angle mort, et lequel ?
3. Qu'est-ce que TOUTES les réponses ont raté ?

**Prompt type du relecteur :**

```
Tu relis les productions d'un LLM Council. Cinq conseillers ont répondu indépendamment à cette question :

---
[question cadrée]
---

Voici leurs réponses anonymisées :

**Réponse A :** [réponse]
**Réponse B :** [réponse]
**Réponse C :** [réponse]
**Réponse D :** [réponse]
**Réponse E :** [réponse]

Réponds à ces trois questions, précisément, en citant les réponses par leur lettre :
1. Quelle réponse est la plus solide ? Pourquoi ?
2. Quelle réponse a le plus gros angle mort ? Que rate-t-elle ?
3. Qu'ont raté TOUTES les réponses et que le conseil devrait considérer ?

Moins de 200 mots. Sois direct.
```

### Étape 4 : synthèse du président

Un dernier agent reçoit tout : la question, les 5 réponses (désanonymisées, pour savoir qui a dit quoi) et les 5 relectures.

**Prompt type du président :**

```
Tu es le Président d'un LLM Council. Ton rôle : synthétiser le travail de 5 conseillers et de leurs relectures en un verdict final.

La question soumise au conseil :

---
[question cadrée]
---

RÉPONSES DES CONSEILLERS :

**Le Contradicteur :** [réponse]
**Le Penseur des premiers principes :** [réponse]
**L'Expansionniste :** [réponse]
**L'Outsider :** [réponse]
**L'Exécutant :** [réponse]

RELECTURES :

[les 5 relectures]

Produis le verdict avec exactement cette structure :

## Où le conseil s'accorde
[Points sur lesquels plusieurs conseillers ont convergé indépendamment : signaux à haute confiance.]

## Où le conseil s'oppose
[Vrais désaccords. Présente les deux côtés et explique pourquoi des conseillers raisonnables divergent. Ne lisse pas.]

## Angles morts repérés
[Ce qui n'est apparu qu'à la relecture : ce que des conseillers ont raté et que d'autres ont signalé.]

## La recommandation
[Une recommandation claire et directe. Pas « ça dépend ». Une vraie réponse argumentée. Tu peux contredire la majorité si le raisonnement le justifie.]

## La première chose à faire
[Une seule étape concrète. Pas une liste.]

Sois direct, ne nuance pas : tout l'intérêt du conseil est de donner une clarté qu'un seul point de vue ne donne pas.
```

### Étape 5 : présenter le verdict dans le chat

Affiche le verdict directement dans la conversation, en markdown. Ne génère ni HTML ni fichier.

```
## Verdict du conseil : {sujet court}

### Où le conseil s'accorde
{contenu}

### Où le conseil s'oppose
{contenu}

### Angles morts repérés
{contenu}

### La recommandation
{contenu}

### La première chose à faire
{contenu}
```

Reste scannable : puces, phrases courtes.

### Étape 6 : sauvegarder la transcription (optionnel)

Seulement si l'utilisateur le demande ou si la question est assez importante pour y revenir. Dans ce cas, écris `council-transcript-[horodatage].md` dans le dossier du projet, avec la question cadrée, les 5 réponses, les 5 relectures et le verdict.

## Règles importantes

- **Toujours lancer les 5 conseillers en parallèle.** En séquence, on perd du temps et les premières réponses influencent les suivantes.
- **Toujours anonymiser pour la relecture.** Sinon les relecteurs s'alignent sur certains styles de pensée au lieu de juger sur le fond.
- **Le président peut contredire la majorité.** Si 4 conseillers sur 5 disent « fonce » mais que le raisonnement du dernier est le plus solide, il tranche pour lui et explique pourquoi.
- **Ne pas faire passer au conseil des questions triviales.**
- **Répondre en français**, sauf demande contraire.
