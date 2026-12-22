/* Texte und Betriebsmodell zum Braunkohlekraftwerk (Vorbild Niederaußem, BoA-Block K) */
const KU = 'https://www.kuladig.de/Objektansicht/BKM-';
export const KOHLE_QUELLEN = {
  nmps: ['Modern Power Systems, Niederaussem K', 'https://www.modernpowersystems.com/?p=469'],
  niea: ['IEA, Fossil Fuel-Fired Power Generation (Fallstudie Niederaußem)', 'https://iea.blob.core.windows.net/assets/b2ae1d1f-38dd-41e1-891a-5cdea2d997cf/FossilFuel-FiredPowerGeneration.pdf'],
  nnse: ['NS Energy, Steam turbines: how big can they get?', 'https://www.nsenergybusiness.com/analysis/featuresteam-turbines-how-big-can-they-get/'],
  npe: ['Power Engineering, Steam turbine efficiency', 'https://www.power-eng.com/gas/combined-cycle/new-benchmarks-for-steam-turbine-efficiency/'],
  nkit: ['KIT, Exkursion Kraftwerk Niederaußem (2015)', 'https://www.its.kit.edu/download/exkursion/2015/exkursion-2015-RWE_Quiz.pdf'],
  nwp: ['Wikipedia, Kraftwerk Niederaußem', 'https://de.wikipedia.org/wiki/Kraftwerk_Niederau%C3%9Fem'],
  nkup: ['Krätzig & Partner, Kühlturm Niederaußem', 'https://www.kup-ing.de/projekte/kuehlturm-niederaussem/'],
  nksb: ['World Pumps, Kesselspeisepumpe für Niederaußem', 'https://www.sciencedirect.com/science/article/pii/S0262176204001683'],
  nk0: ['KuLaDig, Kraftwerk Niederaußem', KU + '20305000'],
  nkk: ['KuLaDig, Kesselhaus Block K', KU + '20305034'],
  nkm: ['KuLaDig, Maschinenhaus und Schwerbau Block K', KU + '20305085'],
  nke: ['KuLaDig, Elektrofilter Block K', KU + '20305050'],
  nks: ['KuLaDig, Saugzuggebläse Block K', KU + '20305056'],
  nkr: ['KuLaDig, Rauchgasentschwefelung Block K', KU + '20305057'],
  nkt: ['KuLaDig, Kühlturm Block K', KU + '20305098'],
  nkg: ['KuLaDig, Reingasleitungen Block K', KU + '20305066'],
  nkb: ['KuLaDig, Bekohlung Block K', KU + '20305016'],
  nka: ['KuLaDig, Entaschung Block K', KU + '20305074'],
  nkx: ['KuLaDig, Transformatoren Block K', KU + '20305110'],
  nkl: ['KuLaDig, Freileitung nach Rommerskirchen', KU + '20305122'],
  nv1: ['Video: Rundgang im Kraftwerk Niederaußem', 'https://youtu.be/W53mTnH0Ydg'],
  nv2: ['Video: Kölner Stadt-Anzeiger, 360°-Rundgang', 'https://youtu.be/E7OnjpwEiCc'],
  nv3: ['Video: Turbine in Niederaußem', 'https://youtu.be/FSIWIh2Kmuk'],
  nv4: ['Video: Outdoor mit Sebastian, Kraftwerksbesichtigung', 'https://youtu.be/BWHH91RJrug'],
  nv5: ['Video: Outdoor mit Sebastian, Besichtigung in 360°', 'https://youtu.be/dCRs4FQsmXY'],
  nv6: ['Video: Einblick in Kessel und Warte', 'https://youtu.be/L6ZXIFuTBxo'],
};

export const KOHLE = {
  id: 'kohle',
  name: 'Braunkohlekraftwerk',
  modell: 'BoA-Block K nach Vorbild Niederaußem · 1.012 MW',
  kurz: 'Ein großer Kohleblock ist im Kern eine Dampfmaschine: Mühlen trocknen und zermahlen die Braunkohle, der Kessel macht daraus Dampf mit 580 °C, fünf Teilturbinen treiben den Generator an. Dahinter reinigt eine lange Kette aus Filter und Wäsche das Rauchgas, das am Ende durch den Kühlturm abzieht. Klick auf ein Bauteil oder einen Punkt.',
  kpi: [['1.012', 'MW', 'brutto'], ['43', '%', 'Wirkungsgrad'], ['580', '°C', 'Frischdampf'], ['200', 'm', 'Kühlturm']],
  fakten: [
    ['Leistung netto', '965 MW'],
    ['Braunkohle bei Volllast', 'ca. 20.000 t am Tag'],
    ['Frischdampf', '2.620 t/h, 275 bar'],
    ['Kesselhaus', 'über 160 m hoch'],
    ['In Betrieb seit', '2002'],
    ['Stilllegung geplant', '31. März 2030'],
  ],
  order: ['haus', 'leitwarte', 'bekohlung', 'muehle', 'kessel', 'luvo', 'efilter', 'saugzug', 'rea', 'kuehlturm', 'asche', 'hdmd', 'nd', 'kondensator', 'speise', 'speisepumpe', 'generator', 'trafo', 'netz'],
  inner: ['leitwarte', 'bekohlung', 'muehle', 'kessel', 'luvo', 'efilter', 'saugzug', 'rea', 'kuehlturm', 'asche', 'hdmd', 'nd', 'kondensator', 'speise', 'speisepumpe', 'generator', 'trafo'],
  teile: {
    haus: {
      t: 'Gebäude', k: 'Kesselhaus, Schwerbau und Maschinenhalle stehen hintereinander und bilden zusammen den Kraftwerksblock.',
      p: [
        'Das Kesselhaus ist über 160 Meter hoch, mehr als der Kölner Dom. So hoch muss es sein, weil der Kessel als Turm gebaut ist: Alle Heizflächen liegen übereinander. Die beiden kantigen Treppentürme an den Südecken ragen noch etwas weiter auf, am westlichen hängt der Schriftzug.',
        'Davor liegt der Schwerbau. Er trägt schwere Behälter hoch über dem Boden, vor allem den Speisewasserbehälter. Ganz vorn steht die Maschinenhalle mit Turbine und Generator. An ihr Westende schließt direkt der Block mit der Leitwarte an, vorn mit dem türkisen Halbrund auf Stützen.',
        'Lage und Grundrisse im Modell folgen den Vermessungsdaten der Denkmaldatenbank KuLaDig. Fassaden und Türme sind nach Fotos und Videos gebaut, die Höhen der niedrigeren Gebäude geschätzt.',
      ],
      z: [['Kesselhaus Grundfläche', '86,5 × 90 m'], ['Dachkante Kesselhaus', '167,5 m (Modell: 162 m, Türme 172 m)'], ['Bauzeit', '1998 bis 2002'], ['Baukosten', 'ca. 1,2 Mrd. €']],
      q: ['nkk', 'nkm', 'nk0', 'nwp', 'nv1', 'nv4'],
    },
    leitwarte: {
      t: 'Leitwarte', k: 'Von hier aus wird der Block rund um die Uhr überwacht und gesteuert.',
      p: [
        'Auf den großen Bildwänden stehen das Fließbild der Anlage und die wichtigsten Messkurven. An den Pulten davor bedient das Personal über normale Bildschirme Kessel, Turbine und Nebenanlagen.',
        'Die meisten Eingriffe macht die Leittechnik selbst. Sie hält zum Beispiel Dampfdruck, Temperatur und Leistung auf ihren Sollwerten. Die Menschen greifen ein, wenn sie die Last ändern, Anlagen umschalten oder eine Störung gemeldet wird.',
        'Die Warte gehört zum Kraftwerksblock und schließt direkt an die Maschinenhalle an. Wie in den Videos führt vom Hallenboden eine Tür in einen Vorraum und von dort durch eine blau gerahmte Glaswand in die Warte.',
        'Holzwände, blaue Pulte, Glaswand und Säulen folgen den Videos, das Gebäude den Fotos. Die genaue Lage des Raums hinter der runden Fassade und die Zahl der Leitstände sind nicht veröffentlicht und hier angenommen. Die Anzeigen sind Beispielbilder.',
      ],
      z: [['Betrieb', 'rund um die Uhr'], ['Weg zur Halle', 'auf gleicher Ebene durch den Vorraum'], ['Leitstände im Modell', '5 (angenommen)']],
      q: ['nv2', 'nv1', 'nv4', 'nv6'],
    },
    bekohlung: {
      t: 'Bekohlung', k: 'Förderbänder bringen die Rohkohle aus dem Kohlelager bis auf über 70 Meter Höhe in die Bunker am Kessel.',
      p: [
        'Die Kohle kommt mit der Werksbahn aus den Tagebauen. Vom Lager läuft sie über ein Band in den Kohleeckturm, dort knickt die Strecke rechtwinklig ab und führt als lange, schräge Brücke zum Kesselhaus.',
        'Oben verteilen Bänder die Kohle auf acht Bunker, vier links und vier rechts vom Kessel. Sie reichen für rund sieben Stunden. So läuft der Block weiter, wenn an den Bändern gearbeitet wird.',
        'Rheinische Braunkohle besteht gut zur Hälfte aus Wasser. Ein Kilogramm liefert deshalb nur etwa ein Drittel der Energie von Steinkohle. Darum lohnt sich der Transport über weite Strecken nicht, und das Kraftwerk steht direkt am Revier.',
      ],
      z: [['Verbrauch bei Volllast', 'ca. 20.000 t/Tag'], ['Bunker', '8, Vorrat ca. 7 h'], ['Wassergehalt', 'ca. 50 bis 60 %'], ['Höhe der oberen Bänder (Modell)', '73 m']],
      q: ['nkb', 'nmps', 'nkit', 'nv1'],
    },
    muehle: {
      t: 'Kohlemühlen', k: 'Acht Schlagradmühlen trocknen die feuchte Kohle mit heißem Rauchgas und zerschlagen sie zu Staub.',
      p: [
        'Das Schlagrad arbeitet wie Mühle und Gebläse zugleich. Es saugt oben aus dem Kessel rund 1.000 °C heißes Rauchgas durch den Rücksaugeschacht an. In diesen Strom fällt die Kohle. Auf dem Weg nach unten verdampft ein großer Teil ihres Wassers.',
        'In der Mühle zerschlagen die Platten des Rades die Kohle zu feinem Staub. Der Gasstrom trägt ihn durch die Staubleitung zu den Brennern in der Kesselwand.',
        'Für Volllast genügen sieben Mühlen, die achte steht in Reserve. Im Modell steht sie still. Je zwei Mühlen stehen an jeder Kesselwand. Das ergibt sich aus dem Schnittmodell im Kraftwerk, der Weg der Kohle zu ihnen ist vereinfacht.',
      ],
      z: [['Anzahl', '8, davon 7 bei Volllast'], ['Durchsatz je Mühle', 'ca. 142 t/h'], ['Bauart', 'Schlagradmühle ohne Sichter']],
      q: ['nmps', 'niea', 'nkk', 'nv4'],
    },
    kessel: {
      t: 'Dampfkessel', k: 'Im Turmkessel verbrennt der Kohlenstaub, in den Rohren rundherum wird Wasser zu Dampf mit 580 °C.',
      p: [
        'Die Ansicht ist aufgeschnitten wie das Schnittmodell, das im Kraftwerk ausgestellt ist. Unten liegt der Trichter für die Asche, darüber die leere Brennkammer. Dort blasen die Brenner den Kohlenstaub so ein, dass sich in der Mitte ein drehender Feuerball bildet.',
        'Das Rauchgas steigt senkrecht nach oben durch dicht gepackte Rohrbündel und gibt seine Wärme ab. Rot sind die Überhitzer für den Frischdampf, orange die Zwischenüberhitzer für den Dampf, der aus der Hochdruckturbine zurückkommt, grün die Vorwärmer für das Speisewasser. Oben biegt das Gas nach hinten in den Fallzug ab.',
        'Die Wände bestehen selbst aus Rohren. In ihnen verdampft das Wasser in einem einzigen Durchlauf, ohne Trommel. Bei 275 bar gibt es kein Sieden mehr: Das Wasser geht oberhalb von 221 bar gleitend in Dampf über. Man nennt das überkritisch.',
        'Der Kessel steht nicht, er hängt an Stangen unter dem Dach. Im Betrieb dehnt er sich um fast einen Meter nach unten aus. Ein roter Schacht je Mühle holt heißes Rauchgas aus der Brennkammer zurück, um die Kohle zu trocknen.',
        'Reihenfolge und Farben der Rohrbündel sind aus dem Schnittmodell abgelesen. Welches Bündel welche Aufgabe hat, ist aus den Farben geschlossen.',
      ],
      z: [['Brennkammer', '26 × 26 m'], ['Feuerungswärme', 'ca. 2.300 MW'], ['Frischdampf', '275 bar, 580 °C'], ['Zwischenüberhitzung', '600 °C'], ['Rohre', 'ca. 1.100 km'], ['Ausdehnung im Betrieb', 'fast 1 m'], ['Hängende Masse', '35.000 bis 45.000 t, je nach Quelle']],
      q: ['nmps', 'niea', 'nkk', 'nkit', 'nv4', 'nv2'],
    },
    luvo: {
      t: 'Luftvorwärmer', k: 'Hier heizt das Rauchgas die Verbrennungsluft vor.',
      p: [
        'Der Luftvorwärmer ist ein langsam drehendes Rad voller Heizbleche. Eine Seite steht im heißen Rauchgas und nimmt Wärme auf, die andere gibt sie an die frische Verbrennungsluft ab. Zwei Frischluftgebläse drücken die Luft hindurch.',
        'Ein Teil des Gases nimmt den hinteren Kanal am Luftvorwärmer vorbei. Dort wärmen vier rote und vier grüne Rohrbündel Wasser vor. Weiße Kanäle bringen die heiße Luft zu den Brennern.',
        'Kanäle und Rohrbündel folgen dem Schnittmodell im Kraftwerk. Größe und Lage der drehenden Räder sind angenommen.',
      ],
      z: [['Luftvorwärmer', '2'], ['Rauchgas danach', 'ca. 149 bis 184 °C']],
      q: ['niea', 'nmps', 'nv4'],
    },
    efilter: {
      t: 'Elektrofilter', k: 'Hochspannung zieht die Flugasche aus dem Rauchgas, während es waagerecht durch den Filter strömt.',
      p: [
        'Das Rauchgas verlässt das Kesselhaus in Kanälen hoch über der Werksstraße. Vor dem Filter weiten sich die Kanäle zu großen Trichtern, damit das Gas langsamer wird. Hinter dem Filter laufen je zwei Kanäle wieder zusammen und queren die nächste Straße zum Saugzuggebäude.',
        'Am Eintritt verteilen Lochbleche das Gas gleichmäßig. Dann strömt es zwischen großen Metallplatten hindurch. Dazwischen hängen dünne Drähte unter Hochspannung. Um sie herum glimmt die Luft bläulich, das ist die Koronaentladung. Sie lädt die Staubteilchen elektrisch auf, und diese wandern zu den Platten.',
        'Drei elektrische Felder liegen hintereinander. In regelmäßigen Abständen klopfen Hämmer auf drehenden Wellen die Platten ab. Der Staub rutscht in die Trichter im petrolfarbenen Unterbau und wird mit Druckluft zum Silo gefördert. Rund 99,9 Prozent der Asche bleiben so zurück.',
        'Unter den Hauben auf dem Dach stehen die Transformatoren für die Hochspannung. Die äußere Form folgt Fotos von Block K und dem Luftbild, das Kraftwerk Neurath hat dieselbe Bauform. Höhen sind aus den Fotos geschätzt, der innere Aufbau zeigt die übliche Bauart. In Wirklichkeit sind es viel mehr Platten.',
      ],
      z: [['Filter', '2, je 2 Gaswege und 3 Felder'], ['Spannung', 'bis 111 kV, 8 Transformatoren je Filter'], ['Rauchgas', '1,95 Mio. Nm³/h je Filter'], ['Plattenfläche', 'ca. 40.000 m² je Filter'], ['Abscheidung', 'ca. 99,9 %']],
      q: ['nke', 'nmps', 'nv2'],
    },
    saugzug: {
      t: 'Saugzug und Rauchgaskühler', k: 'Zwei große Gebläse ziehen das Rauchgas durch die gesamte Anlage.',
      p: [
        'Kessel, Vorwärmer und Filter bremsen das Gas. Die Gebläse gleichen das aus und halten im Kessel einen leichten Unterdruck. So tritt an undichten Stellen Luft ein und kein Rauchgas aus. Jeder Elektrofilter ist an ein Gebläse angeschlossen.',
        'Die Gebläse stehen hinter dem Filter, damit der Staub die Schaufeln nicht abschleift. Von hier drücken sie das Gas weiter durch die Wäsche bis in den Kühlturm.',
        'Vor der Wäsche kühlen Rohrbündel das Gas von 160 auf 100 °C. Diese Wärme geht zurück in den Prozess. Das ist einer der Gründe, warum der Block aus derselben Kohle deutlich mehr Strom macht als seine Vorgänger.',
        'Das Gebäude folgt den Fotos. Der Weg der Kanäle im Inneren und die Lage der Kühler auf dem Dach sind angenommen.',
      ],
      z: [['Gebläse', '2'], ['Rauchgas nach dem Kühler', 'ca. 100 °C'], ['Zurückgewonnene Wärme', 'ca. 80 MW'], ['Gebäude', 'ca. 111 × 24 m']],
      q: ['nks', 'nmps', 'niea'],
    },
    rea: {
      t: 'Rauchgaswäsche', k: 'Ein Regen aus Wasser und Kalkstein bindet das Schwefeldioxid. Übrig bleibt Gips.',
      p: [
        'In zwei Waschtürmen steigt das Rauchgas durch mehrere Sprühebenen auf. Das Schwefeldioxid löst sich im Wasser und reagiert mit dem Kalkstein. Im Sumpf wird Luft eingeblasen, und es entsteht Gips, der in der Baustoffindustrie verwendet wird.',
        'Das gereinigte Gas ist danach feucht und nur noch rund 65 °C warm. Für einen Schornstein hätte es zu wenig Auftrieb. Deshalb führen zwei dicke Kunststoffrohre in den Kühlturm, dessen warme Luft es mit nach oben nimmt.',
        'Die Quellen nennen für die Rohre 40 oder 55,5 Meter Höhe. Das Modell nutzt den Wert aus KuLaDig. Aufbau und Größe der Waschtürme sind angenommen.',
      ],
      z: [['Entschwefelung', 'über 95 %'], ['Waschlinien', '2'], ['Reingasrohre', '2, je 9 m Durchmesser'], ['Höhe der Rohre', '55,5 m']],
      q: ['nkr', 'nkg', 'nkup', 'nmps'],
    },
    kuehlturm: {
      t: 'Kühlturm', k: 'Der 200 Meter hohe Turm kühlt das Wasser aus dem Kondensator, ganz ohne Ventilator.',
      p: [
        'Das warme Wasser wird in gut zehn Metern Höhe verteilt und rieselt durch Einbauten nach unten. Unten strömt zwischen den Stützen Luft herein, erwärmt sich und steigt auf. Dieser Kamineffekt braucht keinen Antrieb.',
        'Ein kleiner Teil des Wassers verdunstet dabei. Das ist die weiße Wolke: Wassertropfen, kein Rauch. Allerdings zieht hier auch das gereinigte Rauchgas mit ab, und mit ihm das CO₂.',
        'Weil das Rauchgas noch Säurereste enthält, besteht die Schale aus einem besonders säurefesten Beton. Im Mittel ist sie nur 24 Zentimeter dick. Als der Turm gebaut wurde, war er der höchste der Welt.',
      ],
      z: [['Höhe', '200 m'], ['Durchmesser am Boden', '152,5 m'], ['Mittlere Wanddicke', '24 cm'], ['Stützen', '48'], ['Kühlwasser', 'ca. 15 °C (Auslegung)']],
      q: ['nkup', 'nkt', 'niea', 'nwp'],
    },
    asche: {
      t: 'Entaschung', k: 'Was von der Kohle nicht verbrennt, wird als Nassasche und Flugasche getrennt gesammelt.',
      p: [
        'Schwere Schlacke fällt aus dem Kessel in ein Wasserbad, den Nassentascher. Das Wasser schreckt sie ab und dichtet zugleich den Kessel unten gegen Luft ab. Ein Kratzband zieht sie heraus.',
        'Die feine Flugasche aus den Elektrofiltern wird mit Druckluft durch Rohre in ein Silo geblasen. Von dort geht die Asche zurück in den ausgekohlten Teil der Tagebaue.',
        'Der Verlauf der Leitungen im Modell ist vereinfacht.',
      ],
      z: [['Silos', '2, für Nassasche und Filterasche']],
      q: ['nka', 'nmps'],
    },
    hdmd: {
      t: 'Hoch- und Mitteldruckturbine', k: 'Der heiße Dampf arbeitet zuerst hier: erst mit 275, dann nachgeheizt mit rund 60 bar.',
      p: [
        'In der einflutigen Hochdruckturbine entspannt sich der Frischdampf auf rund 60 bar. Er ist hier noch sehr dicht, deshalb sind die Schaufeln kurz und das Gehäuse schmal, aber dickwandig.',
        'Nach dem Nachheizen im Kessel strömt er in die Mitteldruckturbine. Dort tritt er in der Mitte ein und teilt sich nach beiden Seiten. So heben sich die Schubkräfte auf die Welle weitgehend auf.',
        'Alle Teilturbinen und der Generator sitzen auf einer gemeinsamen Welle mit 3.000 Umdrehungen pro Minute. Im Modell dreht sie sich stark verlangsamt. Die hellen Fäden zeigen den Weg des Dampfes durch die Schaufeln.',
      ],
      z: [['Bauart', 'Siemens, 5 Gehäuse: 1 HD, 1 MD, 3 ND'], ['Eintritt Hochdruck', '275 bar, 580 °C'], ['Eintritt Mitteldruck', 'ca. 60 bar (typisch), 600 °C'], ['Drehzahl', '3.000 U/min']],
      q: ['nnse', 'npe', 'nmps', 'nv3'],
    },
    nd: {
      t: 'Niederdruckturbinen', k: 'Drei große Teilturbinen unter gelben Hauben holen die letzte Energie aus dem Dampf.',
      p: [
        'Der Dampf dehnt sich bis fast ins Vakuum aus und nimmt dabei mehr als das Tausendfache an Raum ein. Dafür braucht es viel Querschnitt. Deshalb gibt es drei Niederdruckturbinen, jede mit zwei Ausströmseiten.',
        'Die Schaufeln werden von der Mitte nach außen immer länger. Die letzten messen 1.146 Millimeter. An ihrer Spitze sind sie schneller als der Schall.',
        'Das dicke silberne Rohr darüber bringt den Dampf aus der Mitteldruckturbine. Die Hauben stehen direkt auf dem Hallenboden, der Turbinentisch darunter ist vom Boden getrennt, damit sich Schwingungen nicht übertragen. Die Fäden zeigen den Dampf: Er tritt oben ein, teilt sich nach beiden Seiten und fällt dann in den Kondensator.',
      ],
      z: [['Anzahl', '3, je zweiflutig'], ['Letzte Schaufel', '1.146 mm'], ['Austrittsfläche', '6 × 12,5 m²']],
      q: ['nnse', 'npe', 'nv2', 'nv3', 'nkit'],
    },
    kondensator: {
      t: 'Kondensator', k: 'Unter den Niederdruckturbinen wird der Dampf wieder zu Wasser.',
      p: [
        'Der Abdampf strömt nach unten auf Tausende dünner Rohre, durch die Kühlwasser fließt. Er kondensiert, und sein Volumen schrumpft schlagartig. Dadurch entsteht ein starker Unterdruck, der den Dampf durch die Turbine zieht.',
        'Je kälter das Kühlwasser, desto tiefer der Druck und desto mehr Strom entsteht. Der Block arbeitet mit zwei Druckstufen von 28 und 34 Millibar, das ist rund ein Dreißigstel des normalen Luftdrucks.',
        'Blau markiert ist das kalte Wasser vom Kühlturm, orange das erwärmte auf dem Rückweg. Die Leitungen liegen in Wirklichkeit unter der Erde, ihr Verlauf hier ist angenommen.',
      ],
      z: [['Druck', '28 und 34 mbar'], ['Kühlwasser', 'ca. 15 °C (Auslegung)'], ['Wärmeabgabe bei Volllast', 'gut 1.000 MW (gerechnet)']],
      q: ['niea', 'npe'],
    },
    speise: {
      t: 'Speisewasser', k: 'Das kondensierte Wasser wird in Stufen vorgewärmt und mit hohem Druck zurück in den Kessel gepumpt.',
      p: [
        'Zehn Stufen wärmen das Wasser nach und nach auf 295 °C vor: sechs Niederdruckvorwärmer, der Speisewasserbehälter mit Entgaser und drei Hochdruckvorwärmer. Den Dampf dafür liefern Anzapfungen der Turbine.',
        'Das klingt nach Verlust, spart aber Brennstoff: Der abgezweigte Dampf gibt seine gesamte Wärme ans Wasser ab, statt sie im Kondensator an den Kühlturm zu verlieren.',
        'Der Weg im Modell: Pumpen im Keller fördern das Kondensat durch die Niederdruckvorwärmer in den Speisewasserbehälter. Von dort fällt es zur Speisewasserpumpe, die es durch die Hochdruckvorwärmer in den Kessel drückt. Der Behälter steht so hoch, damit das heiße Wasser vor der Pumpe nicht verdampft. Der Verlauf der Rohre ist vereinfacht.',
      ],
      z: [['Speisewasser', '295 °C'], ['Vorwärmstufen', '10'], ['Druck nach der Pumpe', 'rund 300 bar (geschätzt)']],
      q: ['niea', 'npe', 'nkm'],
    },
    speisepumpe: {
      t: 'Speisewasserpumpe', k: 'Sie drückt das Wasser gegen den vollen Kesseldruck und hat dafür eine eigene Dampfturbine.',
      p: [
        'Aus dem Speisewasserbehälter läuft das Wasser zuerst durch eine Vorpumpe. Sie hebt den Druck etwas an, damit in der Hauptpumpe keine Dampfblasen entstehen. Die Hauptpumpe hat mehrere Laufräder hintereinander und bringt das Wasser auf rund 300 bar.',
        'Das kostet bei Volllast überschlägig 28 Megawatt. Statt eines Elektromotors treibt deshalb eine kleine Dampfturbine die Pumpe an. Sie bekommt Dampf, der in der Hauptturbine schon einen Teil seiner Arbeit geleistet hat.',
        'Der Abdampf dieser Turbine geht nach unten in einen eigenen Kondensator. Das Vakuum dort lässt den Dampf weiter arbeiten und verbessert so den Wirkungsgrad. Das Kondensat fließt zurück in den Wasserkreislauf.',
        'Über die Drehzahl der Turbine lässt sich die Wassermenge an die Last anpassen. Die Anordnung und die Rohrwege im Modell sind angenommen, dazu gibt es keine veröffentlichten Pläne.',
      ],
      z: [['Hersteller', 'Pumpe KSB, Turbine Alstom'], ['Fördermenge', 'ca. 2.620 t/h'], ['Leistung', 'rund 28 MW (gerechnet)'], ['Antrieb', 'Dampfturbine mit eigenem Kondensator']],
      q: ['nksb', 'nmps'],
    },
    generator: {
      t: 'Generator', k: 'Er wandelt die Drehung der Welle in Strom um, bis zu 1.012 Megawatt.',
      p: [
        'Im Läufer fließt Gleichstrom und macht ihn zu einem starken Elektromagneten. Er dreht sich 50 Mal pro Sekunde im Ständer und erzeugt in dessen Kupferwicklungen Wechselstrom mit 50 Hertz.',
        'Die Wicklungen sind in drei Gruppen um den Umfang versetzt. So entstehen drei Phasen, die nacheinander ihren Höchstwert erreichen. Im Modell sind sie rot, gelb und blau.',
        'Der Strom verlässt den Generator mit 27.000 Volt. Bei dieser Leistung fließen weit über 20.000 Ampere je Phase, deshalb laufen die Leiter in dicken, gekapselten Rohren.',
        'Im gelben Haus am Ende der Welle sitzt die Erregung. Sie liefert den Gleichstrom für den Läufer.',
      ],
      z: [['Leistung', '1.012 MW brutto'], ['Spannung', '27 kV'], ['Frequenz', '50 Hz']],
      q: ['nmps', 'nkx', 'nv2', 'nv3'],
    },
    trafo: {
      t: 'Transformatoren', k: 'Zwei Maschinentransformatoren heben die Spannung von 27 auf 400 Kilovolt.',
      p: [
        'Je höher die Spannung, desto kleiner der Strom und desto geringer die Verluste auf der Leitung. Die beiden Transformatoren stehen in eigenen Häusern, die das Brummen dämmen.',
        'Sie haben eine besondere Geschichte: Gebaut wurden sie 1971 für das Kernkraftwerk Mülheim-Kärlich, das nur kurz am Netz war.',
        'Zwei kleinere Transformatoren versorgen den Block selbst. Mühlen, Gebläse und Pumpen brauchen zusammen rund 50 Megawatt.',
      ],
      z: [['Maschinentransformatoren', '2 × 750 MVA'], ['Spannung', '27 / 400 kV'], ['Baujahr', '1971'], ['Eigenbedarf', '2 Transformatoren, 27 / 10 kV']],
      q: ['nkx', 'nk0'],
    },
    netz: {
      t: 'Netzanschluss', k: 'Über eine Freileitung geht der Strom zur Umspannanlage Rommerskirchen.',
      p: [
        'Jede Phase besteht aus einem Bündel von vier Seilen. Das senkt die Verluste an der Oberfläche der Leiter, die sonst bei dieser Spannung knistern.',
        'Braunkohleblöcke laufen am günstigsten gleichmäßig durch. Mit viel Wind- und Sonnenstrom im Netz müssen sie ihre Leistung aber immer öfter senken und wieder hochfahren.',
        'Block K soll nach heutigem Stand Ende März 2030 vom Netz gehen. Der Mast im Modell ist ein einfacher Platzhalter.',
      ],
      z: [['Spannung', '380 / 400 kV'], ['Leiter', 'Viererbündel je Phase'], ['Ziel', 'Umspannanlage Rommerskirchen']],
      q: ['nkl', 'nwp'],
    },
  },
  src: ['nk0', 'nmps', 'niea', 'nkup'],
};

/* Vereinfachtes Betriebsmodell: Last in % von 1.012 MW brutto. 43 % netto bei Volllast (Quelle), Teillastkurve und Mindestlast 50 % angenommen,
   Eigenbedarf 47 MW (1.012 brutto − 965 netto), Heizwert 9,5 MJ/kg, CO₂ 407 g je kWh Brennstoff. */
export function kohleBetrieb(l) {
  const x = l / 100, on = l >= 50;
  const eta = on ? 43 - 14 * Math.pow(1 - x, 2) : 0;
  const P = on ? 1012 * x : 0, net = on ? 965 * x : 0, Q = on ? net / (eta / 100) : 0;
  return { l, on, P, net, eta, Q, kohle: Q * 3.6 / 9.5, dampf: on ? 2620 * x : 0, co2: on ? 407 / (eta / 100) : 0,
    st: !on ? (l > 0 ? 'Unter Mindestlast: Block bleibt aus' : 'Stillstand') : x > 0.97 ? 'Volllast' : 'Teillast' };
}

const zahl = (x, d = 0) => x.toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
KOHLE.ctl = {
  label: 'Last des Blocks', min: 0, max: 100, step: 1, value: 90, out: (v) => zahl(v) + ' %',
  state: (l) => kohleBetrieb(l),
  curve: { x: [0, 100], y: [0, 50], xt: [0, 20, 40, 60, 80, 100], yt: [[43, '43 %']], f: (l) => kohleBetrieb(l).eta, mark: (b) => [b.l, b.eta], aria: 'Elektrischer Wirkungsgrad in Prozent über der Last in Prozent, vereinfacht' },
  read: (b) => ({ rows: [
    ['Leistung brutto', zahl(b.P), 'MW'], ['Leistung netto', zahl(b.net), 'MW'], ['Wirkungsgrad', b.on ? zahl(b.eta, 1) : '–', '%'],
    ['Braunkohle', zahl(Math.round(b.kohle / 10) * 10), 't/h'], ['Dampf', zahl(Math.round(b.dampf / 10) * 10), 't/h'], ['CO₂', b.on ? zahl(b.co2) : '–', 'g/kWh']], st: b.st }),
};
