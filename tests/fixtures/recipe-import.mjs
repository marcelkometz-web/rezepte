import {readFile} from 'node:fs/promises';
import {buildExpansion, COURSE_COUNTS} from '../../scripts/build-recipe-expansion.mjs';

export async function loadRecipeFixture() {
  if (process.env.PRIVATE_RECIPE_FIXTURE) {
    return JSON.parse(await readFile(process.env.PRIVATE_RECIPE_FIXTURE, 'utf8'));
  }
  const {foods} = JSON.parse(await readFile(new URL('../../data/food-references.json', import.meta.url), 'utf8'));
  const variants = [0,1,2,4,5,6,7,8,9,10,11,12,14,15,17,21,23,29,30,33,34,35,36,39];
  const pairs = variants.flatMap((first, index) => variants.slice(index + 1).map(second => [first, second]));
  const methods = ['cold','simmer','oven','pan','frozen'];
  const blueprints = [];
  for (const [course, count] of Object.entries(COURSE_COUNTS)) {
    for (let position = 0; position < count; position++) {
      const index = blueprints.length;
      const dessert = course === 'dessert';
      const ingredients = [[51, dessert ? 100 : 230], [24, dessert ? 15 : 36], ...pairs[index].map(ref => [ref, 1])];
      if (index < 21) ingredients.push([87, 10]);
      if (index % 3 === 0) ingredients.push([26, 5]);
      if (index < 15) ingredients.push([45, 1]);
      blueprints.push({
        title: 'Prüfgericht ' + (index + 1), course, ingredients,
        method: methods[index % methods.length], timeMinutes: 20,
        prep: ['Erster Prüfschritt für die Mengenangabe.', 'Zweiter Prüfschritt für die Temperatur von 75 °C.', 'Dritter Prüfschritt für die Portionsangabe.']
      });
    }
  }
  const existingTitles = Array.from({length:384}, (_, i) => 'Prüfbestand ' + i);
  return buildExpansion(foods, blueprints, {existingTitles});
}
