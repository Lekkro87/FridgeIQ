import type { CategoryKey, Item } from '../types'

// Lagerungs- und Konservierungstipps (ohne KI, fest in der App).
// Zuerst pro frischem Lebensmittel (gleicher Name wie in freshFoods.ts), sonst pro Kategorie.
// Gefrier-Zeiten sind vorsichtige Richtwerte für die Qualität bei -18 °C.

export interface StorageTip {
  /** Wo und wie lagern */
  store: string
  /** Weitere Tipps gegen Verschwendung */
  tips: string[]
  /** Haltbarkeit im Gefrierschrank in Monaten; 0 = nicht zum Einfrieren geeignet */
  freezeMonths: number
  /** Wie einfrieren (bzw. warum besser nicht) */
  freeze: string
  /** Andere Wege, es haltbar zu machen */
  preserve?: string
}

const FOOD_TIPS: Record<string, StorageTip> = {
  Tomaten: {
    store: 'Nicht in den Kühlschrank: bei Zimmertemperatur behalten sie ihr Aroma. Mit dem Stielansatz nach unten lagern.',
    tips: ['Getrennt von Gurken und Salat lagern, Tomaten lassen sie schneller welken.', 'Weiche Tomaten sind perfekt für Sauce oder Suppe.'],
    freezeMonths: 6, freeze: 'Ganz oder gewürfelt einfrieren, danach nur noch zum Kochen verwenden. Die Haut löst sich beim Auftauen von selbst.',
    preserve: 'Als Tomatensauce einkochen.',
  },
  Salat: {
    store: 'Im Gemüsefach, in ein feuchtes Tuch oder eine Box gewickelt.',
    tips: ['Welken Salat 10 Minuten in kaltes Wasser legen, dann wird er wieder knackig.', 'Erst kurz vor dem Essen waschen und anmachen.'],
    freezeMonths: 0, freeze: 'Nicht einfrieren, die Blätter werden matschig.',
  },
  Gurke: {
    store: 'Nicht zu kalt lagern: vorne im Gemüsefach oder an einem kühlen Ort (ca. 10–12 °C).',
    tips: ['Nicht neben Tomaten und Äpfeln lagern, sonst wird sie schneller weich.', 'Angeschnittene Gurke mit der Schnittfläche nach unten auf einen Teller legen.'],
    freezeMonths: 0, freeze: 'Roh nicht einfrieren, sie wird wässrig.',
    preserve: 'Als Essiggurken einlegen oder gleich als Gurkensalat verbrauchen.',
  },
  Paprika: {
    store: 'Ganz lassen und im Gemüsefach lagern.',
    tips: ['Schrumpelige Paprika schmeckt geröstet oder in Sauce noch gut.'],
    freezeMonths: 6, freeze: 'In Streifen schneiden und roh einfrieren, gefroren direkt in die Pfanne geben.',
    preserve: 'Geröstet in Öl einlegen und im Kühlschrank aufbewahren.',
  },
  Karotten: {
    store: 'Grün abschneiden (es zieht Wasser), dann in einer Box oder einem feuchten Tuch ins Gemüsefach.',
    tips: ['Weich gewordene Karotten für ein paar Stunden in kaltes Wasser stellen.', 'Schalen und Enden für Gemüsebrühe sammeln.'],
    freezeMonths: 12, freeze: 'In Scheiben 2–3 Minuten blanchieren, abschrecken und einfrieren.',
  },
  Zucchini: {
    store: 'Im Gemüsefach, aber nicht zu kalt.',
    tips: ['Große, weiche Zucchini eignen sich gut für Puffer und Suppen.'],
    freezeMonths: 6, freeze: 'Geraspelt oder gewürfelt einfrieren, gut für Puffer, Suppen und Saucen.',
  },
  Brokkoli: {
    store: 'Im Gemüsefach in ein feuchtes Tuch wickeln, nach 3–5 Tagen verbrauchen.',
    tips: ['Den Strunk schälen und mitkochen, er schmeckt wie die Röschen.', 'Gelbe Röschen sind noch essbar, schmecken aber kräftiger.'],
    freezeMonths: 12, freeze: 'Röschen 2 Minuten blanchieren, abschrecken und einfrieren.',
  },
  Champignons: {
    store: 'In einer Papiertüte im Kühlschrank, nicht in Plastik (darin schwitzen sie).',
    tips: ['Erst kurz vor dem Kochen putzen, nicht waschen.'],
    freezeMonths: 6, freeze: 'In Scheiben roh einfrieren und gefroren direkt braten.',
    preserve: 'In dünnen Scheiben trocknen.',
  },
  Spinat: {
    store: 'Im Kühlschrank, locker in einer Box mit Küchenpapier. Schnell verbrauchen.',
    tips: ['Spinat, der welk wird, passt noch gut in Smoothie, Suppe oder Nudeln.'],
    freezeMonths: 10, freeze: 'Kurz blanchieren, gut ausdrücken und portionsweise einfrieren.',
  },
  Zwiebeln: {
    store: 'Kühl, dunkel, trocken und luftig, nicht im Kühlschrank und nicht neben Kartoffeln.',
    tips: ['Angeschnittene Zwiebeln in einer Box in den Kühlschrank und in 1–2 Tagen verbrauchen.'],
    freezeMonths: 6, freeze: 'Gehackt einfrieren, gefroren direkt anbraten.',
  },
  Knoblauch: {
    store: 'Kühl, dunkel, trocken und luftig, nicht im Kühlschrank.',
    tips: ['Keimender Knoblauch ist noch essbar, den grünen Keim herausschneiden.'],
    freezeMonths: 6, freeze: 'Geschälte Zehen oder gehackt einfrieren.',
  },
  Kartoffeln: {
    store: 'Kühl (4–10 °C), dunkel und trocken, zum Beispiel im Keller. Nicht in den Kühlschrank, dort werden sie süß.',
    tips: ['Nicht neben Zwiebeln oder Äpfeln lagern, sonst keimen sie schneller.', 'Keime und grüne Stellen großzügig wegschneiden.', 'Übrige gekochte Kartoffeln: Bratkartoffeln oder Gröstl.'],
    freezeMonths: 3, freeze: 'Roh nicht einfrieren. Gekocht als Püree oder Gratin einfrieren geht gut.',
  },
  Avocado: {
    store: 'Harte Avocados bei Zimmertemperatur nachreifen lassen, reife in den Kühlschrank.',
    tips: ['Neben einem Apfel oder einer Banane reift sie schneller.', 'Angeschnitten den Kern drinlassen, mit Zitronensaft beträufeln und abdecken.'],
    freezeMonths: 4, freeze: 'Als Mus mit etwas Zitronensaft einfrieren, gut für Aufstriche und Smoothies.',
  },
  'Äpfel': {
    store: 'Kühl, am besten im Gemüsefach. Dort halten sie mehrere Wochen.',
    tips: ['Getrennt von anderem Obst und Gemüse lagern, Äpfel lassen es schneller reifen.', 'Äpfel mit Druckstellen zuerst essen oder zu Apfelmus kochen.'],
    freezeMonths: 12, freeze: 'Als Spalten (mit Zitronensaft) oder Apfelmus einfrieren.',
    preserve: 'Zu Apfelmus einkochen oder Apfelringe trocknen.',
  },
  Bananen: {
    store: 'Bei Zimmertemperatur, getrennt von anderem Obst, am besten aufgehängt.',
    tips: ['Braune Bananen sind am süßesten: perfekt für Bananenbrot, Pancakes oder Smoothies.'],
    freezeMonths: 3, freeze: 'Geschält in Stücken einfrieren, gefroren gemixt ergibt das ein cremiges Eis.',
  },
  Beeren: {
    store: 'Im Kühlschrank, ungewaschen in einer flachen Box.',
    tips: ['Erst kurz vor dem Essen waschen.', 'Schimmelige Beeren sofort aussortieren, damit der Rest hält.'],
    freezeMonths: 10, freeze: 'Einzeln auf einem Teller vorfrieren, dann in einen Beutel geben, so kleben sie nicht zusammen.',
    preserve: 'Zu Marmelade einkochen.',
  },
  Erdbeeren: {
    store: 'Im Kühlschrank, ungewaschen und mit Grün.',
    tips: ['Erst kurz vor dem Essen waschen und das Grün entfernen.', 'Weiche Erdbeeren passen gut in Smoothie oder Joghurt.'],
    freezeMonths: 10, freeze: 'Gewaschen, ohne Grün auf einem Teller vorfrieren, dann in einen Beutel geben.',
    preserve: 'Zu Marmelade einkochen.',
  },
  Zitronen: {
    store: 'Im Kühlschrank halten sie mehrere Wochen, bei Zimmertemperatur etwa 1–2 Wochen.',
    tips: ['Angeschnittene Zitrone mit der Schnittfläche nach unten auf einen Teller legen.'],
    freezeMonths: 6, freeze: 'Saft in Eiswürfelformen einfrieren, Schale abreiben und ebenfalls einfrieren.',
  },
  Weintrauben: {
    store: 'Im Kühlschrank, ungewaschen und am Stiel.',
    tips: ['Erst kurz vor dem Essen waschen.'],
    freezeMonths: 10, freeze: 'Gewaschen einfrieren, gefroren sind sie ein erfrischender Snack.',
  },
  Milch: {
    store: 'Im Kühlschrank, nicht in der Tür (dort wird es wärmer). Geöffnet in 3–5 Tagen verbrauchen.',
    tips: ['Das Mindesthaltbarkeitsdatum ist kein Verfallsdatum: anschauen, riechen, probieren.', 'Leicht saure Milch eignet sich noch für Pancakes.'],
    freezeMonths: 3, freeze: 'Einfrieren geht, sie kann sich dabei trennen: nach dem Auftauen gut schütteln und zum Kochen verwenden.',
  },
  Joghurt: {
    store: 'Im Kühlschrank. Ungeöffnet oft noch lange nach dem Mindesthaltbarkeitsdatum gut.',
    tips: ['Anschauen, riechen, probieren: Ist er nicht schimmelig und schmeckt normal, ist er gut.', 'Etwas Flüssigkeit oben ist Molke, einfach unterrühren.'],
    freezeMonths: 2, freeze: 'Einfrieren geht, er wird danach etwas körnig: gut für Smoothies oder zum Backen.',
  },
  Butter: {
    store: 'Im Kühlschrank, gut verpackt, weil sie Gerüche annimmt.',
    tips: ['Für streichfähige Butter ein kleines Stück in der Butterdose bei Zimmertemperatur lassen.'],
    freezeMonths: 6, freeze: 'In der Originalverpackung zusätzlich in einen Beutel geben und einfrieren.',
  },
  'Käse': {
    store: 'Im Kühlschrank in Käsepapier oder einer Box, nicht in Frischhaltefolie (darin schwitzt er).',
    tips: ['Bei Hartkäse kleine Schimmelstellen großzügig (ca. 1 cm) wegschneiden, Weichkäse mit Schimmel wegwerfen.', 'Reste reiben und zum Überbacken verwenden.'],
    freezeMonths: 3, freeze: 'Hartkäse gerieben einfrieren, ideal zum Überbacken.',
  },
  Eier: {
    store: 'Im Kühlschrank, im Karton und mit der Spitze nach unten.',
    tips: ['Frischetest: Ei in ein Glas Wasser legen. Bleibt es am Boden liegen, ist es frisch, schwimmt es oben, wegwerfen.', 'Eier nicht waschen.'],
    freezeMonths: 10, freeze: 'Nie in der Schale einfrieren. Aufgeschlagen und verquirlt oder Eiweiß und Dotter getrennt einfrieren.',
  },
  'Hühnerbrust': {
    store: 'An der kältesten Stelle im Kühlschrank (unten, über dem Gemüsefach), in 1–2 Tagen verbrauchen.',
    tips: ['Rohes Huhn nicht waschen, das verteilt nur Keime.', 'Immer gut durchgaren.'],
    freezeMonths: 6, freeze: 'Flach im Gefrierbeutel einfrieren. Im Kühlschrank auftauen, aufgetaut nicht roh wieder einfrieren.',
  },
  Faschiertes: {
    store: 'Ganz unten im Kühlschrank und am Kauftag verarbeiten.',
    tips: ['Immer gut durchgaren.', 'Was du heute nicht brauchst, gleich einfrieren.'],
    freezeMonths: 3, freeze: 'Flach im Gefrierbeutel einfrieren, dann taut es schnell auf. Im Kühlschrank auftauen.',
  },
  Schinken: {
    store: 'Im Kühlschrank, geöffnet in 3–4 Tagen verbrauchen.',
    tips: ['Reste passen gut in Schinkenfleckerl, Pizza-Toast oder Rührei.'],
    freezeMonths: 2, freeze: 'Portionsweise mit Backpapier dazwischen einfrieren.',
  },
  Lachs: {
    store: 'An der kältesten Stelle im Kühlschrank, in 1–2 Tagen verbrauchen.',
    tips: ['Frischer Fisch riecht nach Meer, nicht nach Fisch.'],
    freezeMonths: 3, freeze: 'Gut verpackt einfrieren und im Kühlschrank auftauen.',
  },
  Brot: {
    store: 'Im Brotkasten oder Tontopf, nicht im Kühlschrank (dort wird es schneller altbacken).',
    tips: ['Altbackenes Brot: Knödel, Semmelbrösel, French Toast oder Brotsalat.', 'Schimmeliges Brot ganz wegwerfen, nicht nur die Stelle.'],
    freezeMonths: 3, freeze: 'In Scheiben einfrieren und direkt gefroren toasten.',
  },
  Semmeln: {
    store: 'Am besten am selben Tag essen, sonst in einer Papiertüte lagern.',
    tips: ['Altbackene Semmeln würfeln und als Knödelbrot oder Brösel verwenden.'],
    freezeMonths: 3, freeze: 'Einfrieren und zum Aufbacken mit etwas Wasser besprühen, 5 Minuten bei 180 °C.',
  },
  'Kräuter': {
    store: 'Wie Blumen in ein Glas Wasser stellen, oder in ein feuchtes Tuch im Kühlschrank. Basilikum nicht in den Kühlschrank.',
    tips: ['Welke Kräuter passen noch gut in Pesto, Suppe oder Sauce.'],
    freezeMonths: 6, freeze: 'Gehackt mit etwas Wasser oder Öl in Eiswürfelformen einfrieren.',
    preserve: 'Trocknen oder zu Pesto verarbeiten.',
  },
  Reste: {
    store: 'Schnell abkühlen lassen (höchstens 2 Stunden bei Zimmertemperatur), dann in einer geschlossenen Box in den Kühlschrank und in 2–3 Tagen essen.',
    tips: ['Beim Aufwärmen gut durcherhitzen.', 'Gekochten Reis besonders schnell abkühlen und nur einmal aufwärmen.'],
    freezeMonths: 3, freeze: 'Portionsweise einfrieren und mit Datum beschriften.',
  },
}

const CATEGORY_TIPS: Record<CategoryKey, StorageTip> = {
  obst: {
    store: 'Je nach Sorte kühl oder bei Zimmertemperatur. Äpfel und Bananen getrennt lagern, sie lassen anderes Obst schneller reifen.',
    tips: ['Weiches Obst passt noch gut in Smoothies, Kompott oder Kuchen.'],
    freezeMonths: 10, freeze: 'Geschnitten auf einem Teller vorfrieren, dann in einen Beutel geben.',
    preserve: 'Zu Marmelade oder Kompott einkochen.',
  },
  gemuese: {
    store: 'Meist im Gemüsefach, in einer Box oder einem feuchten Tuch.',
    tips: ['Welkes Gemüse in kaltes Wasser legen, viele Sorten werden wieder knackig.', 'Reste in Suppe, Curry oder Ofengemüse verwerten.'],
    freezeMonths: 10, freeze: 'Viele Sorten kurz blanchieren, abschrecken und einfrieren.',
  },
  milch: {
    store: 'Im Kühlschrank, geöffnet rasch verbrauchen.',
    tips: ['Das Mindesthaltbarkeitsdatum ist kein Verfallsdatum: anschauen, riechen, probieren.'],
    freezeMonths: 2, freeze: 'Einfrieren geht meist, die Konsistenz ändert sich aber: danach zum Kochen und Backen verwenden.',
  },
  kaese: {
    store: 'Im Kühlschrank in Käsepapier oder einer Box.',
    tips: ['Hartkäse: kleine Schimmelstellen großzügig wegschneiden. Weich- und Frischkäse mit Schimmel wegwerfen.'],
    freezeMonths: 3, freeze: 'Hartkäse gerieben einfrieren, ideal zum Überbacken.',
  },
  fleisch: {
    store: 'An der kältesten Stelle im Kühlschrank. Das Verbrauchsdatum („zu verbrauchen bis“) nicht überschreiten.',
    tips: ['Was du nicht rechtzeitig brauchst, vor dem Datum einfrieren.', 'Immer gut durchgaren.'],
    freezeMonths: 4, freeze: 'Flach und luftdicht verpackt einfrieren, im Kühlschrank auftauen.',
  },
  fisch: {
    store: 'An der kältesten Stelle im Kühlschrank, in 1–2 Tagen verbrauchen. Das Verbrauchsdatum nicht überschreiten.',
    tips: ['Frischer Fisch riecht nach Meer, nicht nach Fisch.'],
    freezeMonths: 3, freeze: 'Gut verpackt einfrieren und im Kühlschrank auftauen.',
  },
  eier: {
    store: 'Im Kühlschrank, im Karton und mit der Spitze nach unten.',
    tips: ['Frischetest im Wasserglas: Bleibt das Ei liegen, ist es frisch, schwimmt es oben, wegwerfen.'],
    freezeMonths: 10, freeze: 'Nie in der Schale einfrieren, nur aufgeschlagen und verquirlt.',
  },
  brot: {
    store: 'Im Brotkasten, nicht im Kühlschrank.',
    tips: ['Altbackenes wird zu Knödeln, Bröseln oder French Toast.', 'Bei Schimmel ganz wegwerfen.'],
    freezeMonths: 3, freeze: 'In Scheiben einfrieren und direkt gefroren toasten.',
  },
  getraenke: {
    store: 'Kühl und dunkel. Geöffnete Säfte in den Kühlschrank und in wenigen Tagen trinken.',
    tips: [],
    freezeMonths: 0, freeze: 'Flaschen nicht einfrieren, sie können platzen. Saftreste gehen in Eiswürfelformen.',
  },
  trocken: {
    store: 'Trocken, kühl und luftdicht (gegen Motten), zum Beispiel in Gläsern.',
    tips: ['Nudeln, Reis und Mehl halten trocken gelagert oft weit über das Mindesthaltbarkeitsdatum.'],
    freezeMonths: 0, freeze: 'Nicht nötig, trocken gelagert hält es lange.',
  },
  konserven: {
    store: 'Kühl und trocken. Geöffnet in ein Glas oder eine Box umfüllen, in den Kühlschrank und in 2–4 Tagen verbrauchen.',
    tips: ['Aufgewölbte oder rostige Dosen nicht mehr verwenden.'],
    freezeMonths: 3, freeze: 'Geöffnete Reste (z. B. Tomaten, Bohnen) können in einer Box eingefroren werden.',
  },
  tiefkuehl: {
    store: 'Bei -18 °C im Gefrierschrank, luftdicht verpackt gegen Gefrierbrand.',
    tips: ['Im Kühlschrank auftauen und Aufgetautes nicht roh wieder einfrieren.'],
    freezeMonths: 6, freeze: 'Ist schon tiefgekühlt: Kühlkette nicht unterbrechen.',
  },
  suesses: {
    store: 'Trocken und kühl, Schokolade nicht in den Kühlschrank.',
    tips: ['Weißer Belag auf Schokolade ist harmloser Fett- oder Zuckerreif.'],
    freezeMonths: 0, freeze: 'Nicht nötig, trocken gelagert hält es lange.',
  },
  saucen: {
    store: 'Geöffnet in den Kühlschrank (z. B. Ketchup, Mayonnaise) und den Hinweis auf dem Etikett beachten.',
    tips: [],
    freezeMonths: 3, freeze: 'Selbstgemachte Saucen portionsweise einfrieren.',
  },
  sonstiges: {
    store: 'Lagerhinweis auf der Verpackung beachten.',
    tips: ['Mindesthaltbarkeitsdatum: oft noch gut, anschauen, riechen, probieren. Verbrauchsdatum („zu verbrauchen bis“): nicht überschreiten.'],
    freezeMonths: 3, freeze: 'Viele Lebensmittel lassen sich luftdicht verpackt einfrieren.',
  },
}

/** Tipps für ein Produkt: zuerst nach genauem Namen (frisches Lebensmittel), sonst nach Kategorie */
export function storageTipFor(item: Pick<Item, 'name' | 'category'>): StorageTip {
  return FOOD_TIPS[item.name.trim()] ?? CATEGORY_TIPS[item.category]
}

/** Hinweis für Produkte, die schon im Gefrierschrank liegen */
export const THAW_TIP = 'Im Kühlschrank auftauen und dann rasch verbrauchen. Aufgetautes nicht roh wieder einfrieren.'
