# Chroniques Oubliées Fantasy 2ème édition

## Utilisation

Consultez la [documentation](https://stephaned68.github.io/COF2e/)

Testez la version beta sur [Roll20](https://app.roll20.net/join/20677494/PzCI6Q)

## Version courante

v1.19.0 [Screenshot](cof2e.png)

## Notes de version

### Version _1.19.0_ (2026-11-30)

- Fiche de PJ:
  - Ajout d'options de dés aux jets de caractéristiques
  - Ajout des compétences d'artisanat du Compagnon du joueur
  - Ajout d'une option de configuration des langues (Osgild/Golarion)
  - Reconnaissance des noms des potions dans la section _Ressources_
  - Reconnaissance des noms des capacités de sort
  - Ajout des modificateurs d'attaque `predilection` et `specialisation`
  - Ajout d'un bouton pour utiliser un objet dans la section _Equipement_
  - Ajout du jet d'attaque opposé dans la propriété de capacité `roll: xxxx`
  - Affichage d'une icone sur les attaques liées à un équipement
  - Ajout de la propriété d'arme `recharge` pour l'action de rechargement
  - Déplacement du profil d'une voie de l'onglet _Configuration_ à _Capacités_
  - Gestion des potions à la ceinture dans l'onglet _En main_
  - Amélioration de la gestion des buffs

- Fiche de PNJ:
  - Ajout d'un bouton de transfert d'une ressource à un PJ
  - Ajout d'une fréquence _par tour_ aux capacités
  - Prise en compte des PC à l'import d'un statblock
  - Prise en compte de `/2` aux DM des coups spéciaux
  - Ajout d'un bouton pour utiliser un objet

### Version _1.18.0_ (2026-09-20)

- Fiche de PJ:
  - Ajout des jets secrets au MJ (commande `/s`)
  - Ajout du bouton d'activation des buffs dans l'onglet Attaques
  - Amélioration des boutons Chance (affichage des DM en cas de dépense après une attaque ratée)
  - Ajout de la condition spéciale _sans défense_ (cible avec DEF -5)
  - Ajout de la propriété `bonus` aux équipements (bonus de compétence)
  - Ajout des propriétés `type: parchemin`, `type: grimoire`, `type: combat` et `type: jour` aux ressources
  - Ajout du modificateur d'attaque `crit` pour les coups critiques
  - Ajout du modificateur d'attaque `seuil` pour les effets à partir d'un seuil au D20
  - Fonction *LOOT* sans le script MOD ChatSetAttr
  - Ajout d'une aide à la sélection des deux premières voies au niveau 1
  - Ajout d'une aide à la sélection des modificateurs de peuples
  - Ajout de la catégorie de taille du peuple
  - Prise en compte de la petite taille pour le maniement des armes

- Fiche de PNJ:
  - Ajout des rangs de boss & filtres narratifs (Bestiaire)
  - Ajout de la zone _Equipement divers_
  - Prise en charge des capacités _par initiative_
  - Fonction *LOOT* sans le script MOD ChatSetAttr

### Version _1.17.1_ (2026-07-19)

- Fiche de PJ:
  - Ajout des Points d'Ego et des capacités combat/jour aux boutons de récupération
  - Ajout des maîtrises de compétences liées aux peuples (compagnon compris)
  - Ajout des propriétés `mods` et `options` aux équipements de type arme
  - Amélioration des armes maîtrisées (arme magique avec +X dans son nom)
  - Ajout de 4 langues personnalisées + possibilité de renommer les langues standard
  - Inversion du nombre d'utilisations des capacités à usage limité
  - Ajout de conditions d'armure pour les buffs (comparaison avec l'_agi-max_ de l'armure portée)
  - Ajout du _pacte occulte_ des mages
  - Interactions avec **COFantasy2** (contact/lancer, potions, décompte des PM et capacités)

- Fiche de PNJ:
  - Modification de la case à cocher _Attaques multiples_ par un nombre d'attaques (1 par défaut)
  - Amélioration de l'import des attaques à distance d'un statblock
  - Inversion du nombre d'utilisations des capacités à usage limité
  - Interactions avec **COFantasy2** (paramètres des capacités)

### Version _1.16.0_ (2026-06-08)

- Fiche de PJ:
  - Gestion des Points d'Ego du profil de Psionique
  - Amélioration des DM temporaires (message d'information, récupération)
  - Affichage optionnel d'un bouton _Fin de tour_ sur les attaques
  - Amélioration des jets de caractéristiques pour les capacités réglées sur _Demander_
  - Ajout d'une saisie de modificateur aux jets de capacités et de compétences depuis le bouton caractéristique +
  - Ajout de `DM/2` dans les DM supplémentaires des options tactiques (_Frappe du justicier_)
  - Corrections sur la gestion des voies de prestige
  - Possibilité d'indiquer plusieurs capacités (nom + description) par rang dans les voies 7 à 9
  - Changement de syntaxe des propriétés de capacités `selonRang` et `buff`
  - Ajout de la propriété de capacité `pcorphelin` pour calcul correct des PV maximum
  - Ajout de `atk N` et `jet N` dans la propriété de capacité `roll`
  - Ajout des modificateurs d'attaque `aoe` et `save`
  - Ajout des options high fantasy de _Récupération complète_ et _Concentration puissante_

- Fiche de PNJ:
  - Ajout de 2 coups spéciaux paramétrables (pour un total de 5)
  - Corrections sur les jets de caractéristiques
  - Corrections sur les scores d'attaque de base

### Version _1.15.1_ (2026-04-08)

- Fiche de PJ:
  - Affichage optionnel des options tactiques favorites sur le sous-onglet Attaques
  - Ajout d'une option de configuration pour les options tactiques favorites
  - Ajout d'un champ post-it pour saisie de notes "techniques"
  - Ajout d'un bouton pour le combat à deux armes dans le sous-onglet _En main_
  - Ajout d'une case pour le combat en milieu aquatique dans le sous-onglet _En main_
  - Prise en compte des armes maîtrisées par profil
  - Ajout d'une icone pour afficher les maîtrises martiales
  - **Compagnon du Joueur**
    - Ajout des peuples optionnels et des profils
    - Prise en compte des bonus de manoeuvres et aux DM des armes

- Fiche de PNJ:
  - Ajout d'un modificateur d'attaque btn:N pour afficher un bouton de chat d'appel de la capacité no N
  - Possibilité d'envoyer une description anonyme du PNJ dans le chat
  - Affichage optionnel des capacités favorites sur le sous-onglet Attaques
  - Ajout d'une option de configuration pour les capacités favorites

### Version _1.14.0_ (2026-01-31)

- Fiche de PJ:
  - Ajout d'une liste d'options tactiques activables avec bonus d'attaque, dé bonus/malus, DM supplémentaires
  - Suppression des buffs au DM et conversion en options tactiques
  - Meilleure prise en charge des jets liés aux capacités (propriété `roll:`)
  - Amélioration des buffs de capacités (propriété `buff:`)
  - Ajout d'un contrôle du bonus maximum de compétence
  - Gestion des DM temporaires
  - Ajout des emojis des compétences dans le popup Roll20
  - Remplacement du menu de chat des états préjudiciables par un popup Roll20
  - Assignation automatique des paramètres de base d'une nouvelle attaque

- Fiche de PNJ:
  - Ajout d'un bouton de réinitialisation des utilisation de capacités
  - Ajout d'un onglet _Version_
  - Ajout d'une case à cocher _Mook_ (pour liaison des PV par attribut ou par valeur en cas d'utilisation du script _TokenMod_)
  - Ajout de la liste des ressources à l'onglet _Equipement_
  - Ajout d'une option pense-bête pour le script _TokenMod_
  - Ajout de la possibilité d'afficher les informations de tactique et/ou les notes dans une infobulle visible du MJ uniquement

### Version _1.13.0_ (2026-01-04)

- Prise en charge de l'action _Aider_ (script MOD SetChatAttr nécessaire)
- Ajout de 4 compétences personnalisées optionnelles
- Ajout d'un champ pour le score d'attaque à distance de base à la fiche de PNJ
- Ajout d'un champ Genre à la fiche de PNJ
- Mise à jour automatique des PV en cas d'utilisation d'un consommable de soins
- Prise en charge de l'import de texte (voies et créatures) depuis le DRS officiel
- Gestion des effets prolongés des attaques et capacités
- Prise en charge du script MOD AddCustomTurn pour les effets prolongés

### Version _1.12.0_ (2025-11-30)

- Sélection d'un jet sec, de capacité ou de compétence au clic sur une caractéristique
- Plus d'insertion automatique d'inline-roll [[ ]] dans le texte d'une capacité si ce dernier en comporte déjà
- Effacement de la liaison entre une ligne d'arme et de munition quand le type d'attaque n'est pas _trait_
- Pas d'affichage des champs fréquence d'utilisation pour les capacités dont le nombre d'utilisation maximum est 0
- Ajout gestion des Points de Chance à la fiche de PNJ

### Version _1.11.0_ (2025-11-11)

- Correction DM x 2 si le seuil de critique est inférieur à 20
- Ajout de boutons _Récupérations_ et _Soins_ au menu d'actions du PJ
- Ajout d'une mention pour les manoeuvres avec modificateur de taille
- Ajout du jet opposé sur l'utilisation d'une manoeuvre
- Ajout de champs pour les scores d'attaque au contact (jet de manoeuvre opposé) et magique aux fiches de PNJ
- Possibilité de combiner les options tactiques avec une option spécifique au PJ

### Version _1.10.0_ (2025-10-31)

- Raz des capacités utilisées par combat / par jour en cas de récupération rapide ou complète
- Raz des PM maximum en cas de récupération complète
- Ajout d'un sous-onglet pour les RD et Résistances aux DM sur la fiche de PJ
- Ajout d'une section dépliante pour les RD et Résistances aux DM sur la fiche de PNJ
- Ajout d'attributs vitesse pour les déplacements
- Prise en charge des valeurs de buffs qui changent à certains rangs dans une voie
- Prise en charge des manoeuvres spéciales dans les jets d'attaque
- Ajout de listes de tailles et de type de créatures sur la fiche de PNJ
- Ajout d'une option pour cibler un token lors d'un jet d'attaque
- Effacement de l'option tactique choisie après un jet d'attaque
- Ajout d'un bouton caché à utiliser en [macro](https://stephaned68.github.io/COF2e/pc-tech#menus-et-macros) pour un menu des actions du personnage dans le chat
- Prise en charge de ressources consommables de type `soins`
- Ajout d'un bouton _Consommable_ à la liste des ressources
- Ajout du nombre d'utilisations par jour/combat aux capacités de PNJ

### Version _1.9.0_ (2025-09-28)

- Possibilité de cacher les voies n° 4, 5 et 6.
- Ajout d'un type de buff _Tous les test de caracs_ et _Tous les jets d'attaque_.
- Ajout d'un paramètre _temporaire_ dans la définition d'un buff.
- Ajout d'un bouton pour regrouper les buffs temporaires par leur nom et les activer/désactiver.
- Ajout des attributs `voies_rang3`, `voies_rang4`, `voies_rang5` avec le nombre de voies dans lesquelles les rangs 3 à 5 sont atteints.
- Remplacement de la propriété de capacité `evol` par la propriété `selonRang`.
- Ajout d'une option de configuration pour lancer un seul d20 dans les jets de compétence.
- Harmonisation des icones d'états préjudiciables avec le token marker set du script MOD _COFantasy2_.
- Mise au point de l'option _Etats préjudiciables_ de l'interface _Token Mod_.

### Version _1.8.0_ (2025-08-31)

- Prise en compte des capacités épiques dans le calcul des rangs dans la voie et des PV (propriété `epic:`).
- Prise en compte des capacités épiques _Défense héroïque_ et _Mana épique_ dans le calcul de la DEF et des PM
- Possibilité de compter le trésor en PO ou en PA.
- Ajout d'une option dans la configuration _Token Mod_ pour appliquer une teinte au token quand le nombre de PV tombe au-dessous de sa valeur maximum.
- Ajout d'un bouton pour copier la configuration par défaut depuis une fiche nommée _PJBase_ ou _PNJBase_.
- Ajout d'une option dans les coups spéciaux des PNJ pour n'affecter que la prochaine attaque.

### Version _1.7.0_ (2025-07-27)

- Sous-onglet _Maîtrises_ dans l'onglet _Capacités_ pour les langues et les maîtrises spéciales d'armes & armures.
- Ajout d'un popup Roll20 sur le bouton DR pour choisir Récupération _Rapide_ ou _Complète_ ou _Se dépasser_.
- Ajout de la possibilité d'indiquer `jet:N` dans le champ _Spécial_ d'une attaque de PNJ pour afficher la description du jet correspondant dans le chat Roll20.
- Ajout d'une option _Token Mod_ dans l'onglet Script pour permettre aux joueurs d'interagir avec le token de leur personnage.
  - Redimensionnement du token et liaison par défaut des barres aux attributs.
  - Application optionnelle d'un marker lorsque les PV tombent à 0.
  - Application optionnelle d'un marker avec compteur de PC restants.
  - Application optionnelle de markers selon les états préjudiciables subis.

### Version _1.6.0_ (2025-06-22)

- Déplacement des propriétés magiques des armes vers les modificateurs d'attaque.
- Ajout d'un champ _Prédicats si porté_ aux lignes d'attaques et d'équipements.
- Création de deux lignes d'attaque pour une arme avec la propriété _lancer_.
- Ajout de la possibilité d'épingler les jets des capacités à la barre d'actions Roll20.
- Ajout d'une gestion de compétences dans la fiche de PNJ.
- Ajout de 3 coups spéciaux dans la fiche de PNJ.
- Ajout d'une liste de munitions sur l'onglet Equipement (script MOD _COFantasy2_).

### Version _1.5.0_ (2025-05-08)

- Ajout d'un onglet Notes aux fiches de PJ (cases _Apparence_, _Biographie_, _Contacts_, _Aventures_).
- Ajout d'une couleur de fond aux PV selon l'état courant (Jaune si moins de 50% de PV restants, Rouge si 1 PV restant, Rouge foncé si 0 PV restant).
- Ajout d'une * aux noms des capacités de sort en mode affichage.
- Ajout d'un ajustement optionnel des PM dépensés par une capacité de sort.
- Prise en compte des capacités avec paramètre évolutif.
- Amélioration des objets en main (main gauche selon bouclier équipé ou pas).
- Mise au point de la vérification des points de capacités et du calcul auto des PV.
- Correction de l'import PDF pour les voies de magie destructrice et magie élémentaire.
- Ajout de la possibilité d'épingler certains jets à la barre d'actions Roll20.
- Ajout de buffs aux DMs avec possibilité de jet optionnel.
- Ajout d'une gestion d'attributs personnalisés.
- Ajout d'une case attaque active/inactive pour le script MOD _COFantasy2_.

### Version _1.4.0_ (2025-04-08)

- Ajout d'un bouton pour afficher un check-up de l'état du personnage.
- Ajout d'un bouton pour activer la concentration sur les capacités de sort.
- Ajout des tables de coups et d'échecs critiques sur les fiches de PJ et PNJ.
- Ajout d'une _Roll Query_ pour les DM des sorts de zone en attaque.
- Prise en compte des propriétés magiques des armes.
- Prise en compte des règles optionnelles de peur.
- Prise en compte de la valeur d'Ombre.
- Ajout des bonus de base aux titres des jets d'attaques, de capacités et de compétences.
- Ajout de tags aux jets dans le chat.
- Amélioration des textes descriptifs dans les jets de capacités.
- Ajustements cosmétiques pour les cases à cocher et boutons radio.

### Version _1.3.0_ (2025-03-09)

- Ajout de buffs aux caractéristiques pris en compte dans les attributes dérivés.
- Ajout d'un contrôle sur le niveau minimum requis pour les rangs de capacités.
- Ajout d'une case _En selle_ (pour gestion de la _Voie du cavalier_).
- Affichage optionnel d'un bouton Chance dans les jets de caracs, d'attaques et de capacités.
- Prise en compte de l'état Immobilisé pour les jets d'attaque avec dé malus.
- Ajout de toutes les armes et armures dans la liste des équipements reconnus.
- Gestion simplifée du suivi des munitions.
- Gestion de l'usure des armes (low-fantasy).
- Ajout d'une option pour départager les jets d'initiative identiques.
- Ajout d'un menu de chat pour les états préjudiciables.
- Ajout de 4 listes d'actions sur l'onglet Script des fiches de PJ et PNJ.
- Prise en compte des attaques groupées sur la fiche de PNJ.
- Ajout d'un onglet Equipement simplifié sur la fiche de PNJ.
- Correction d'un bug dans l'appel du _Persomancien_.

### Version _1.2.0_ (2025-02-04)

- Ajout d'une gestion des armures, boucliers et casques équipés.
- Ajout d'une option pour vérifier les points de capacités utilisés.
- Déplacement de l'import des voies dans un sous-onglet Import de l'onglet Capacités.
- Ajout d'une icône pour chaque nom de voie en mode Edition pour l'import du texte des capacités.
- Modification du calcul des DR max avec une base de 2 sauf pour les profils d'Aventuriers (3 DR).
- Modification du calcul des PC max avec une base de 2 sauf pour les profils de Mystiques (3 PC).
- Ajout d'options de configuration pour forcer la valeur max des PV, DR, PC et PM.
- Modification du champ RD dans la fiche de PNJ.
- Amélioration de le reconnaissance d'inline-rolls dans les descriptions de capacités.
- Ajout du détail de la bourse par type de pièces et total du trésor en PA.
- Ajout de la gestion des objets en main.
- Ajout de la possibilité de lier un FX Roll20 aux jets de caractéristiques et d'attaques.
- Persomancien (version expérimentale).
- Ajout des boutons des menus d'action sur la fiche de PNJ.

### Version _1.1.0_ (2025-01-05)

- Ajout d'un bouton pour le test de chance.
- Ajout d'un champ paramètre et d'un champ propriétés pour chaque capacité.
- Ajout d'un champ PV de voie pour chaque voie.
- Rangs 1 des voies 1,2 & 3 cochés par défaut.
- Ajout d'une option de calcul automatique des PV max.
- Ajout de la gestion de compagnons.
- Ajout d'options d'attaque pour script MOD _COFantasy2_.
- Remplacement de l'import de profil en JSON par un import de voie depuis le PDF des règles.
- Ajout d'un bouton de génération de l'équipement de base du profil.
- Ajout de la gestion de l'AGI/CON maximum selon l'armure.
- Ajout de l'onglet Script et des options d'attaque sur les fiches de PNJ.
- Ajout d'un champ propriétés sur les ressources.

### Version _1.0.0_ (2024-12-24)

Version initiale
