export const CHRISTMAS = 'weihnachtsessen';
export const CHRISTMAS_TYPES = Object.freeze({
  'weihnachten-backen': 'Backen',
  'weihnachten-kochen': 'Kochen',
  'weihnachten-beilagen': 'Beilagen',
  'weihnachten-desserts': 'Desserts',
  'weihnachten-getraenke': 'Getränke',
});

const excluded = 'ohne-weihnachten';
const icons = ['🍪', '🍽️', '🥔', '🍨', '☕'];

export function isChristmasFilter(filter) {
  return filter === CHRISTMAS || Object.hasOwn(CHRISTMAS_TYPES, filter);
}

export function christmasType(recipe, categories) {
  if (categories.includes(excluded)) return '';
  const assigned = categories.find(tag => Object.hasOwn(CHRISTMAS_TYPES, tag));
  if (assigned) return assigned;

  const title = String(recipe.title || '').toLocaleLowerCase('de');
  if (/glühwein|kinderpunsch|weihnachtspunsch/.test(title)) return 'weihnachten-getraenke';
  if (/brat(?:apfel|äpfel)|spekulatius.*(?:eis|creme|mousse|dessert)/.test(title)) return 'weihnachten-desserts';
  if (/stollen|kipferl|zimtstern|kokosmakrone|vanille.mandel.plätzchen|buchweizen.linzer.torte|weihnachtsplätzchen/.test(title)) return 'weihnachten-backen';
  if (/schweinefilet mit apfel.rotkohl|putenbrust mit rosenkohl und apfel.senf|lachs im backpapier mit rosenkohl und hirse|gänsebraten|entenbraten|festtagsbraten/.test(title)) return 'weihnachten-kochen';
  if (/^(?:apfelrotkohl|apfel.rotkohl|orangen.rotkohl|rotkohl als beilage)\b/.test(title)) return 'weihnachten-beilagen';
  if (categories.includes(CHRISTMAS) || /weihnacht|festtags/.test(title)) {
    if (/punsch|getränk|kakao|glühwein/.test(title) && !/kuchen|kekse|plätzchen/.test(title)) return 'weihnachten-getraenke';
    if (/plätzchen|kuchen|kekse|gebäck|lebkuchen|spekulatius/.test(title)) return 'weihnachten-backen';
    if (/dessert|nachtisch|mousse|eis\b|pudding/.test(title) || categories.includes('dessert')) return 'weihnachten-desserts';
    if (/beilage|rotkohl|knödel/.test(title) && !/mit |braten/.test(title)) return 'weihnachten-beilagen';
    return 'weihnachten-kochen';
  }
  return '';
}

export function matchesChristmas(recipe, filter, categories) {
  if (!isChristmasFilter(filter)) return true;
  const type = christmasType(recipe, categories);
  return filter === CHRISTMAS ? Boolean(type) : type === filter;
}

function christmasTags(categories, type) {
  const ordinary = categories.filter(tag => !isChristmasFilter(tag) && tag !== excluded);
  if (!type) return ordinary;
  return type === excluded ? [...ordinary, excluded] : [...ordinary, CHRISTMAS, type];
}

export function newChristmasCategories(filter) {
  if (!isChristmasFilter(filter)) return null;
  const type = filter === CHRISTMAS ? 'weihnachten-kochen' : filter;
  const meal = {
    'weihnachten-backen': 'snacks', 'weihnachten-kochen': 'mittag',
    'weihnachten-desserts': 'dessert',
  }[type];
  return christmasTags(meal ? [meal] : [], type);
}

export function christmasField({ recipe, parse, select, form }) {
  const initial = parse(recipe.category);
  const options = [['', 'Automatisch zuordnen'], [excluded, 'Nicht unter Weihnachtsessen anzeigen'], ...Object.entries(CHRISTMAS_TYPES)];
  const choice = select('Weihnachtsessen · Unterkategorie', 'recipe-christmas-type', '', options, type => {
    const currentForm = form();
    const category = currentForm.elements.namedItem('category');
    category.value = christmasTags(parse(category.value), type).join(', ');
    currentForm.dataset.dirty = 'true';
  });
  const control = choice.querySelector('select');
  const sync = (value, title) => {
    const tags = parse(value);
    control.value = tags.includes(excluded) ? excluded : christmasType({title}, tags);
  };
  sync(initial, recipe.title);
  return { choice, sync };
}

export function renderChristmasNavigation({target, overview, filter, recipes, query, matches, choose, h, button}) {
  if (!target) return;
  target.hidden = !overview || !isChristmasFilter(filter);
  if (target.hidden) {
    target.replaceChildren();
    return;
  }
  const main = filter === CHRISTMAS;
  const items = Object.entries(CHRISTMAS_TYPES).map(([type, label], index) => {
    const count = recipes.filter(recipe => matches(recipe, query, type)).length;
    return button([
      h('span', {class:'snack-icon', 'aria-hidden':'true'}, icons[index]),
      h('span', {class:'snack-type-copy'}, h('strong', {}, label), h('span', {}, `${count} ${count === 1 ? 'Rezept' : 'Rezepte'}`)),
    ], () => choose(type), `snack-type ${type === filter ? 'active' : ''}`, {'data-christmas-type':type, 'aria-pressed':String(type === filter)});
  });
  const count = recipes.filter(recipe => matches(recipe, query, CHRISTMAS)).length;
  target.replaceChildren(
    h('div', {class:'snack-heading'},
      h('h2', {}, main ? 'Weihnachtsessen' : `Weihnachtsessen · ${CHRISTMAS_TYPES[filter]}`),
      button(main ? '← Alle Kategorien' : '← Zum Weihnachtsessen', () => choose(main ? 'all' : CHRISTMAS), 'text-button')),
    h('div', {class:'snack-types'}, items),
    button(`Alle Weihnachtsrezepte anzeigen (${count})`, () => choose(CHRISTMAS), `chip snack-all ${main ? 'active' : ''}`, {'aria-pressed':String(main)}),
  );
}
