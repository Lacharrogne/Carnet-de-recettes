import { foodWords } from '../lib/foodWords'

/**
 * Aliments bruts reconnus par les régimes (`lib/dietFilters.ts`). Un mot absent
 * d'ici rend l'ingrédient « à vérifier » : mieux vaut un aliment oublié qu'une
 * recette annoncée sans gluten à tort. N'ajouter que des aliments sans gluten ni
 * lactose ; les autres ont leur liste dans `dietFilters.ts`.
 */
export const PLAIN_FOODS = new Set(
  foodWords(`
    eau glacon sel poivre fleur sucre cassonade vergeoise muscovado rapadura
    ail oignon echalote cebette ciboule carotte tomate courgette aubergine poivron piment poireau champignon girolle cepe morille pleurote shiitake chanterelle trompette truffe
    salade laitue sucrine roquette mache batavia romaine mesclun frisee scarole endive chicoree cresson pourpier concombre cornichon epinard brocoli chou fleur bruxelles rave kale romanesco pak choi
    blette bette cardon courge courgeon potiron potimarron butternut citrouille patisson betterave navet panais rutabaga topinambour salsifi crosne radis raifort wasabi celeri fenouil artichaut asperge
    haricot coco flageolet mogette lingot petit pois feve edamame lentille chiche casse pomme terre grenaille patate manioc igname taro legume crudite germe pousse avocat gingembre citronnelle galanga olive capre algue nori wakame kombu
    poire banane plantain orange citron lime combava yuzu clementine mandarine kumquat pamplemousse pomelo fraise framboise myrtille mure cassis groseille airelle cranberry canneberge cerise griotte abricot peche nectarine brugnon prune pruneau mirabelle quetsche
    raisin ananas mangue papaye kiwi rhubarbe melon pasteque figue datte grenade litchi coing kaki nefle goyave passion maracuja physali sureau fruit agrume baie
    basilic persil coriandre menthe ciboulette aneth estragon cerfeuil sauge oseille herbe thym laurier romarin origan marjolaine sarriette serpolet verveine lavande bouquet provence
    epice curry curcuma cumin paprika cannelle muscade girofle cardamome safran anis badiane reglisse fenugrec sumac zaatar piment espelette cayenne ras hanout garam masala colombo quatre cinq baie genievre nigelle vanille
    huile vinaigre balsamique verjus tournesol colza arachide noix noisette amande cajou cacahuete pistache pecan macadamia pignon chataigne marron sesame tahini tahin lin chia chanvre courge pavot graine
    riz basmati thai arborio carnaroli jasmin risotto sauvage quinoa sarrasin mais polenta maizena millet teff sorgho amarante tapioca fecule arrow root lupin perle konjac shirataki
    tofu tempeh soja proteine agar pectine bicarbonate boulanger boulangere
    sirop erable agave miel melasse stevia xylitol confiture gelee marmelade compote coulis concentre pulpe
    cafe the matcha infusion tisane rooibos hibiscu cacao caroube
    vin champagne cidre cognac armagnac calvado rhum vodka gin tequila porto madere marsala saké kirsch amaretto triple sec cointreau limonade soda
    oranger rose karite zeste
  `),
)

/** Mots qui décrivent l'aliment sans rien changer à ce qu'il contient. */
export const PLAIN_WORDS = new Set(
  foodWords(`
    beau belle joli bien tres plus moins presque encore non chacun chaque deux trois quatre cinq six sept huit neuf dix douze une dizaine douzaine
    mur mure mures mur ferme tendre croquant juteux juteuse parfume odorant aromatique aromate neutre leger corse intense brut brute raffine non traite traitee
    concentre deshydrate deshydratee egoutte egouttee rince rincee trempe trempee hydrate rehydrate reserve pressurise pasteurise
    coupe coupee tranche tranchee tranchee detaille taille ecrase ecrasee effeuille emiette emiettee effiloche pile pilee brise brisee presse pressee pres centrifuge filtre
    rapee hachee ciselee emincee concassee mixee battue fondue cuite crue rotie rotis surgelee congelee grillee moulue sechee salee sale sucree sucre poivre dessalee egrene egrainee torrefie torrefiee effilee effile caramelise nappe
    de des en cube cubes julienne brunoise mirepoix rouelle quartier demi moitie tiers segment suprem supreme lamelle batonnet copeau bande carre dee des anneau bouchee
    pave coeur cote cotelette epaule gigot collier noix sous dessous haut pilon manchon carcasse os peau couenne arete chair queue pince tentacule crete
    barquette brique briquette brick bouteille canette tube paquet paquets rouleau plaque plaquette tablette grappe tige bulbe racine cosse epi noyau pepin trognon ecorce pelure coque coquille
    pluche peluche toute touffe tour moulin ramequin louche mesure dose doses gros grosse max maximum minimum environ equivalent
    paris dijon toulouse provence bretagne guerande camargue noirmoutier puy ancien ancienne francais francaise italien italienne grec grecque espagnol asiatique chinois chinoise thailandais japonais mexicain indien creole
    chimique flocon type sorte variete saison jardin marche ferme fermier fermiere label calibre plein air elevage ligne sauvage atlantique ecosse norvege
    optionnel optionnelle option selon envie preference besoin votre ton mon chaque place defaut idealement
    mg matiere grasse teneur taux tout toute tous temperature ambiante frigo refrigere bouillant bouillante
    entier entiere decoupe decoupee pel denoyau equeute equeutee epepine epepinee nettoye nettoyee ouvert ouverte ferme fermee
    long longue court courte rond ronde plat plate large mini maxi geant geante normal normale classique traditionnel
    violet violette orangee orange blond blonde dore doree clair claire fonce foncee nouveau nouvelle primeur tardif
    instantane instantanee express minute rapide moelle degraisse degraissee maigre
    fond gazeuse petillante plate minerale robinet
  `),
)
