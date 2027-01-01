// Search the ingredients that are actually listed, rather than preparation
// notes or older keyword metadata. These aliases also identify food queries
// whose evidence must come from ingredients, even when the title mentions them.
const FOOD_ALIASES = [
  ['Hähnchen','Hühnchen','Huhn','Hühner','Chicken'], ['Rind','Rinder','Rindfleisch'],
  ['Hackfleisch','Hack','Rinderhack'], ['Schwein','Schweinefleisch'], ['Pute','Puten'],
  ['Gans','Gänse','Gänsefleisch'], ['Ente','Enten','Entenfleisch'],
  ['Garnele','Garnelen','Shrimps'], ['Speck','Bacon'],
  ['Möhre','Möhren','Karotte','Karotten'], ['Kartoffel','Kartoffeln'],
  ['Süßkartoffel','Süßkartoffeln'], ['Paprika','Paprikaschote','Paprikaschoten','Spitzpaprika','Gemüsepaprika','Ofenpaprika','Paprikamark'],
  ['Tomate','Tomaten'], ['Gurke','Gurken'], ['Pilz','Pilze','Champignon','Champignons','Austernpilz','Kräuterseitling'],
  ['Bohne','Bohnen'], ['Erbse','Erbsen'], ['Kürbis','Hokkaido','Butternut'],
  ['Ei','Eier','Hühnerei','Hühnereier','Eigelb','Eiweiß'], ['Joghurt','Jogurt'],
  ['Zwiebel','Zwiebeln'], ['Schalotte','Schalotten'], ['Chili','Chilischote','Chilischoten'],
  ['Nuss','Nüsse','Walnuss','Walnüsse','Haselnuss','Haselnüsse','Cashew','Cashews'], ['Mandel','Mandeln'],
  ['Reis','Basmati','Basmatireis'], ['Nudel','Nudeln','Pasta','Spaghetti'],
  ['Linse','Linsen'], ['Kichererbse','Kichererbsen'], ['Hafer','Haferflocken'],
  ['Apfel','Äpfel'], ['Birne','Birnen'], ['Beere','Beeren'],
  ['Erdbeere','Erdbeeren'], ['Himbeere','Himbeeren'], ['Heidelbeere','Heidelbeeren','Blaubeere','Blaubeeren'],
  ['Zitrone','Zitronen','Zitronensaft'], ['Limette','Limetten','Limettensaft']
];
const COMMON_FOODS = ['Fisch','Kabeljau','Forelle','Schinken','Salami','Wurst','Käse','Hüttenkäse','Skyr','Milch','Buttermilch','Ricotta','Kefir','Brot','Mehl','Hafermehl','Roggen','Dinkel','Hirse','Quinoa','Couscous','Bulgur','Mangold','Kohl','Rotkohl','Weißkohl','Pakchoi','Sellerie','Rote Bete','Mais','Rucola','Blattsalat','Eisbergsalat','Mango','Banane','Pfirsich','Aprikose','Ananas','Kiwi','Traube','Kokos','Kakao','Schokolade','Zucker','Honig','Öl','Olivenöl','Rapsöl','Essig','Wasser'];

// Curry remains a dish-name query (e.g. Gemüsecurry), but the seasoning itself
// cannot supply ingredient evidence. Salt, pepper and other spice queries do
// not become matches through recipe titles either.
const SPICE_WORD = /^(?:[a-z]*salz(?:e|flocken)?|[a-z]*pfeffer(?:koerner|pulver|mischung)?|pfefferminze|kraeuter(?:mischung)?|basilikum|petersilie|schnittlauch|oregano|rosmarin|thymian|dill|minze|majoran|bohnenkraut|estragon|salbei|lorbeer(?:blatt|blaetter)?|koriander|kreuzkuemmel|kuemmel|muskat(?:nuss)?|kurkuma|zimt|vanille(?:mark|extrakt)?|nelken?|anis|piment|wacholder(?:beeren)?|cayenne(?:pfeffer)?|chilipfeffer|[a-z]*gewuerz[a-z]*|[a-z]*wuerzmischung[a-z]*|currypulver|curry)$/;
const SPICE_FORM = /^(?:paprika|knoblauch|ingwer|chili|zwiebel|senf)[a-z]*(?:pulver|granulat|flocken|gewuerz|salz|edelsuess|rosenscharf|aroma|extrakt)[a-z]*$/;
const SEASONING = /^(?:edelsuess[a-z]*|rosenscharf[a-z]*|scharf[a-z]*|geraeuchert[a-z]*|gemahlen[a-z]*|getrocknet[a-z]*|pulver|granulat|flocken|gewuerz[a-z]*)$/;
const FRESH = /^(?:frisch[a-z]*|roh[a-z]*|gehackt[a-z]*|gerieben[a-z]*|gewuerfelt[a-z]*|geschnitten[a-z]*|gegrillt[a-z]*|geroestet[a-z]*|eingelegt[a-z]*|abgetropft[a-z]*|entkernt[a-z]*|geschaelt[a-z]*|geputzt[a-z]*|rot[a-z]*|gelb[a-z]*|gruen[a-z]*|orange[a-z]*)$/;
const QUALIFIER = /^(?:edelsuess[a-z]*|rosenscharf[a-z]*|scharf[a-z]*|geraeuchert[a-z]*|gemahlen[a-z]*|getrocknet[a-z]*|pulver|granulat|flocken|frisch[a-z]*|roh[a-z]*|gehackt[a-z]*|gerieben[a-z]*|gewuerfelt[a-z]*|geschnitten[a-z]*|gegrillt[a-z]*|geroestet[a-z]*|eingelegt[a-z]*|abgetropft[a-z]*|entkernt[a-z]*|geschaelt[a-z]*|geputzt[a-z]*|fein|grob|rot[a-z]*|gelb[a-z]*|gruen[a-z]*)$/;
const words = value => value.match(/[a-z]+/g) || [];

function ingredientText(recipe, normalize) {
  const content = value => typeof value==='string' ? normalize(value).trim() : Array.isArray(value) ? value.filter(item=>typeof item==='string').map(normalize).join('\n').trim() : '';
  const listed = content(recipe.zutaten_liste);
  if(listed)return listed;
  const legacy = content(recipe.ingredients);
  if(legacy)return legacy;
  let basis;
  try { basis = typeof recipe.recipes==='string' ? JSON.parse(recipe.recipes) : recipe.recipes; } catch { return ''; }
  if(basis?.kind!=='ingredient-nutrition-v1'||!Array.isArray(basis.ingredients))return '';
  return [...basis.ingredients.map(item=>content(item?.label)),...((Array.isArray(basis.extras) ? basis.extras : []).map(content))].filter(Boolean).join('\n');
}

function ingredientParts(source) {
  // A decimal comma belongs to its quantity. Qualifiers belong to the food
  // before the comma: splitting "Paprika, edelsüß" would invent a vegetable.
  const pieces = source.replace(/(\d),(?=\d)/g,'$1.').split(/\n|;|\||,|\s+(?:und|mit)\s+|[+&]/);
  const parts = [];
  for(const piece of pieces) {
    const part=piece.trim(),tokens=words(part);
    if(!part)continue;
    if(parts.length&&tokens.length&&tokens.every(token=>QUALIFIER.test(token)))parts[parts.length-1]+=' '+part;
    else parts.push(part);
  }
  return parts;
}

function searchableIngredients(source) {
  return ingredientParts(source).map(part=>part.replace(/[a-z]+/g,(word,offset)=>{
    if(SPICE_WORD.test(word)||SPICE_FORM.test(word))return ' ';
    if(!/^(?:paprika|spitzpaprika|gemuesepaprika|ofenpaprika|knoblauch|ingwer|chili)/.test(word))return word;
    const before=words(part.slice(0,offset)),after=words(part.slice(offset+word.length));
    // Decide per occurrence, so "1 Paprika, 1 TL Paprikapulver" retains the
    // vegetable and a powder elsewhere on the same line cannot hide it.
    const qualifiers=[before.at(-1)||'',after[0]||''].filter(token=>SEASONING.test(token));
    // A hot pepper pod is still a vegetable; 'scharfe Paprikaschote' is not
    // the shorthand seasoning 'Paprika scharf'. Powder qualifiers stay banned.
    if(qualifiers.length&&!(/schote[n]?$/.test(word)&&qualifiers.every(token=>/^scharf/.test(token))))return ' ';
    const fresh=FRESH.test(before.at(-1)||'')||FRESH.test(after[0]||'')||/^(?:aus\s+dem\s+glas|in\s+streifen|in\s+wuerfeln)\b/.test(part.slice(offset+word.length).trim());
    const wholeFood=/(?:schote[n]?|wurzel|zehe[n]?|mark)$/.test(word)||/^(?:spitz|gemuese|ofen)paprika$/.test(word);
    const measured=/\b(?:tl|teeloeffel|prise[n]?|messerspitze[n]?)\s+(?:[a-z]+\s+){0,3}$/.test(part.slice(0,offset));
    return measured&&!fresh&&!wholeFood ? ' ' : word;
  })).join(' ');
}

export function createRecipeSearch(ingredientNames, normalize) {
  const groups=FOOD_ALIASES.map(group=>group.map(normalize));
  for(const name of [...ingredientNames,...COMMON_FOODS].map(normalize))if(!groups.some(group=>group.includes(name)))groups.push([name]);
  const wordMatches=(word,alias)=>word===alias||(alias.length>=4&&word.startsWith(alias));
  return (recipe,query='')=>{
    const terms=normalize(query).split(/[\s,;+]+/).filter(Boolean).map(term=>term==='rouladen'?'roulade':term);
    if(!terms.length)return true;
    if(terms.some(term=>(SPICE_WORD.test(term)&&term!=='curry')||SPICE_FORM.test(term)||SEASONING.test(term)))return false;
    const ingredients=searchableIngredients(ingredientText(recipe,normalize)),tokens=words(ingredients),title=normalize(recipe.title);
    return terms.every(term=>{
      const family=groups.find(group=>group.includes(term));
      if(family)return tokens.some(word=>family.some(alias=>wordMatches(word,alias)));
      const related=term.length>=4?groups.filter(group=>group.some(alias=>alias.length>=4&&(term.startsWith(alias)||alias.startsWith(term)))):[];
      if(ingredients.includes(term))return true;
      // Compound dish names remain searchable, while their food prefix still
      // needs ingredient evidence (Paprikapfanne cannot be rescued by powder).
      return title.includes(term)&&(!related.length||related.some(group=>tokens.some(word=>group.some(alias=>wordMatches(word,alias)))));
    });
  };
}
