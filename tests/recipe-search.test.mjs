import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {INGREDIENT_GROUPS,matches} from '../src/domain.mjs';

const recipe = ingredients => ({title:'Familiengericht',zutaten_liste:ingredients});

test('spices cannot match through ingredients, titles or any narrative field',()=>{
  for(const term of ['Salz','Speisesalz','Meersalz','Steinsalz','Himalayasalz','Salzflocken','Pfeffer','Sichuanpfeffer','Zitronenpfeffer','Grillgewürz','Hähnchengewürz','Senfpulver','Paprikapulver','Paprikaaroma','Paprikaextrakt','Paprikaedelsüß','Knoblauchgranulat','Ingwerpulver','Chiliflocken','Kräuter','Basilikum','Zimt']) {
    const row={title:term,ingredients:term,zutaten_liste:term,prep:term,stove_step:term,oven_step:term,airfryer_step:term,description:term,tipps:term};
    assert.equal(matches(row,term),false,term);
  }
  assert.equal(matches(recipe('300 g Hähnchen\nSalz\nPfeffer'),'Hähnchen Salz'),false);
  assert.equal(matches(recipe('180 g Pute\n1 TL Hähnchengewürz'),'Hähnchen'),false);
  assert.equal(matches(recipe('180 g Pute\n1 TL Hähnchengewürz'),'Pute'),true);
  assert.equal(matches(recipe('1 TL Senfpulver'),'Senf'),false);
  assert.equal(matches(recipe('10 g Senf'),'Senf'),true);
});

test('paprika requires vegetables and cannot use a powder-only recipe title',()=>{
  for(const ingredients of ['1 TL Paprikapulver','Paprika, edelsüß','0,5 TL Paprika','Paprika (geräuchert)','gemahlene Paprika','Paprika rosenscharf','1 Prise Paprika','Paprika-Flocken','Paprikaaroma','Paprikaextrakt','Paprikaedelsüß']) {
    assert.equal(matches({...recipe(ingredients),title:'Paprika-Hähnchen'},'Paprika'),false,ingredients);
  }
  for(const ingredients of ['1 Paprika','Rote Paprika, roh, geputzt','2 Paprikaschoten','1 scharfe Paprikaschote','1 Spitzpaprika','150 g Gemüsepaprika','geröstete Paprika','Paprika aus dem Glas, abgetropft','1 EL Paprikamark']) {
    assert.equal(matches(recipe(ingredients),'Paprika'),true,ingredients);
  }
});

test('compound dish names keep matching while the named foods require real ingredient evidence',()=>{
  const row={title:'Paprikapfanne mit Hähnchen',zutaten_liste:'150 g Hähnchenbrust\n1 rote Paprika'};
  assert.equal(matches(row,'Paprikapfanne'),true);
  assert.equal(matches({...row,zutaten_liste:'150 g Hähnchenbrust\n1 TL Paprikapulver'},'Paprikapfanne'),false);
  assert.equal(matches({title:'Hähnchenpfanne',zutaten_liste:'150 g Hähnchenbrust'},'Hähnchenpfanne'),true);
  assert.equal(matches({title:'Hähnchenpfanne',zutaten_liste:'150 g Tofu'},'Hähnchenpfanne'),false);
  assert.equal(matches({title:'Tomatensuppe',zutaten_liste:'200 g Tomaten'},'Tomatensuppe'),true);
});

test('spice masking applies per occurrence and preserves mixed legacy ingredient lines',()=>{
  for(const ingredients of [
    '1 rote Paprika, 0,5 TL Paprika, edelsüß',
    '1 Paprika, 1 TL Paprikapulver',
    '1 Paprika und 1 TL Paprika edelsüß',
    '1 Paprika mit geräuchertem Paprikapulver',
    '1 Paprika 1 TL Paprikapulver',
    '1 TL Paprika, edelsüß, 1 rote Paprika',
    'Hähnchen, rote Paprika, Salz, Pfeffer'
  ])assert.equal(matches(recipe(ingredients),'Paprika'),true,ingredients);
  for(const ingredients of ['Hähnchen, Salz, Paprikapulver','0,5 TL Paprika, edelsüß, 200 g Hähnchen','1 TL Paprika, edelsüß, Salz']) {
    assert.equal(matches(recipe(ingredients),'Paprika'),false,ingredients);
  }
  assert.equal(matches(recipe('1 TL Paprika, edelsüß, 200 g Hähnchen'),'Hähnchen'),true);
});

test('fresh garlic, ginger and chili remain foods while their seasoning forms do not',()=>{
  for(const [query,fresh,spices] of [
    ['Knoblauch',['Knoblauch, roh, geschält','1 Knoblauchzehe','1 TL frisch gehackter Knoblauch','1 TL gehackter Knoblauch'],['Knoblauchgranulat','Knoblauchpulver','1 TL Knoblauch','Knoblauch, getrocknet']],
    ['Ingwer',['Ingwer, frisch','1 TL frisch geriebener Ingwer','Ingwerwurzel'],['Ingwerpulver','gemahlener Ingwer','1 Prise Ingwer']],
    ['Chili',['1 Chilischote','frische Chili','Chili, frisch'],['Chiliflocken','Chilipulver','Chili, getrocknet','1 TL Chili']]
  ]) {
    for(const ingredients of fresh)assert.equal(matches(recipe(ingredients),query),true,ingredients);
    for(const ingredients of spices)assert.equal(matches({...recipe(ingredients),title:query},query),false,ingredients);
  }
  assert.equal(matches(recipe('1 Knoblauchzehe und 1 TL Knoblauchpulver'),'Knoblauch'),true);
  assert.equal(matches(recipe('1 TL Paprika, frisch gewürfelt'),'Paprika'),true);
});

test('ordinary ground foods and food powders remain searchable ingredients',()=>{
  const row=recipe('50 g gemahlene Mandeln\n10 g Kakaopulver');
  assert.equal(matches(row,'Mandeln'),true);
  assert.equal(matches(row,'Kakaopulver'),true);
  assert.equal(matches(row,'Kakao'),true);
});

test('the actual ingredient list overrides stale keywords and structured metadata',()=>{
  const basis=JSON.stringify({kind:'ingredient-nutrition-v1',ingredients:[{label:'Paprika'}]});
  for(const row of [
    {zutaten_liste:'Hähnchen\nPaprikapulver',ingredients:'Hähnchen, Paprika',recipes:basis},
    {zutaten_liste:'Hähnchen',ingredients:'Paprika',recipes:basis},
    {zutaten_liste:'   ',ingredients:'Hähnchen',recipes:basis}
  ])assert.equal(matches({...row,title:'Paprika-Hähnchen'},'Paprika'),false);
  assert.equal(matches({zutaten_liste:' \n ',ingredients:'Hähnchen, Paprika'},'Paprika'),true);
  assert.equal(matches({zutaten_liste:'1 rote Paprika',ingredients:'Paprikapulver'},'Paprika'),true);
});

test('only a structured ingredient basis can supply fallback ingredient evidence',()=>{
  const basis=label=>({kind:'ingredient-nutrition-v1',ingredients:[{label,source:{food:'Paprika'}}],extras:['Salz'],note:'Paprika',ingredientText:'Paprika'});
  for(const encoded of [basis('Rote Paprika, roh, geputzt'),JSON.stringify(basis('Rote Paprika, roh, geputzt'))]) {
    assert.equal(matches({recipes:encoded},'Paprika'),true);
  }
  for(const encoded of [basis('Paprikapulver'),JSON.stringify(basis('Paprikapulver')),'not JSON',{ingredients:[{label:'Paprika'}]},null]) {
    assert.equal(matches({title:'Paprika',recipes:encoded,prep:'Paprika'},'Paprika'),false);
  }
});

test('known foods require ingredient evidence and narratives never supply search matches',()=>{
  const row={title:'Hähnchen-Paprika mit Mango',ingredients:'Brokkoli',prep:'Paprika und Möhren garen',description:'Zitronen',tipps:'Tomaten',stove_step:'Garnelen',oven_step:'Avocado',airfryer_step:'Lasagne'};
  for(const term of ['Hähnchen','Paprika','Mango','Möhren','Zitronen','Tomaten','Garnelen','Avocado','Lasagne'])assert.equal(matches(row,term),false,term);
  for(const title of ['Lasagne','Sarma','Gemüsecurry'])assert.equal(matches({title},title==='Gemüsecurry'?'Curry':title),true,title);
  assert.equal(matches({title:'Pfanne',ingredients:'Curry'},'Curry'),false);
});

test('food aliases, AND queries, German spelling and active filters compose',()=>{
  const row={id:7,title:'Sarma',zutaten_liste:'200 g Hähnchenbrust\n1 rote Paprika\n2 Karotten',category:'{mittag,lowcarb}',prot:30};
  for(const query of ['Haehnchen Paprika','PAPRIKA HÄHNCHEN','Hühnchen Möhren','Sarma Hähnchen','Hähnchen, Paprika'])assert.equal(matches(row,query),true,query);
  assert.equal(matches({...row,zutaten_liste:'Hähnchen\nPaprikapulver'},'Hähnchen Paprika'),false);
  assert.equal(matches({...row,zutaten_liste:'Paprika'},'Hähnchen Paprika'),false);
  for(const filter of ['all','mittag','lowcarb','highprotein'])assert.equal(matches(row,'Hähnchen Paprika',filter),true,filter);
  assert.equal(matches(row,'Hähnchen Paprika','abend'),false);
  assert.equal(matches(row,'Hähnchen Paprika','favorites',['7']),true);
  assert.equal(matches(row,'Hähnchen Paprika','favorites',['8']),false);
  assert.equal(matches(row,'   '),true);
  assert.equal(matches(row,'['),false);
});

test('search follows in-place ingredient mutations and never changes saved recipe data',()=>{
  const row=recipe('Hähnchen\nPaprikapulver'),before=structuredClone(row);
  assert.equal(matches(row,'Paprika'),false);assert.deepEqual(row,before);
  row.zutaten_liste='Hähnchen\nPaprika';assert.equal(matches(row,'Paprika'),true);
  row.zutaten_liste='Hähnchen\nPaprika, edelsüß';assert.equal(matches(row,'Paprika'),false);
  const picker=Object.values(INGREDIENT_GROUPS).flat();
  assert.equal(picker.includes('Kräuter'),false);
  for(const ingredient of ['Knoblauch','Ingwer','Chili'])assert.equal(picker.includes(ingredient),true);
});

test('curated recipes match exactly the paprika and chicken vegetable ingredients',async()=>{
  const data=JSON.parse(await readFile(new URL('../data/recipe-expansion-20261101.json',import.meta.url),'utf8'));
  const expected=query=>data.recipes.filter((row,index)=>{
    const refs=data.blueprints[index].ingredients.map(([ref])=>ref);
    return refs.some(ref=>[22,87].includes(ref))&&(query==='Paprika'||refs.includes(26));
  }).map(row=>row.title).sort();
  for(const query of ['Paprika','Hähnchen Paprika'])assert.deepEqual(data.recipes.filter(row=>matches(row,query)).map(row=>row.title).sort(),expected(query),query);
  assert.equal(expected('Paprika').length,21);
  for(const query of ['Salz','Pfeffer'])assert.equal(data.recipes.filter(row=>matches(row,query)).length,0,query);
});
