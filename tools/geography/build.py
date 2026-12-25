"""Builds the plan's geography: the ground with nothing built on it (tools/ground/base.js), data/city/waters.js, watercourses.js,
landforms.js, the sources they cite and the anchor in config.js.

  python3 build.py <input folder> <project folder>

The input folder holds (see README.md in this folder):
  cop30.tif        Copernicus GLO-30 tile N41 E012
  bld.parquet      Overture buildings for the plan area
  water.parquet    Overture water for the plan area
  landuse.parquet  Overture land use for the plan area

Everything historical is in the tables at the top of this file, each entry with
the ids of the sources it rests on. Positions typed here are world metres
(x east, z south of the anchor).
"""
import json
import heapq
import os
import sys

import affine
import numpy as np
import pyarrow.parquet as pq
import rasterio
import rasterio.features
import shapely
import shapely.ops
from scipy.interpolate import griddata
from scipy.ndimage import (binary_dilation, distance_transform_edt, gaussian_filter,
                           map_coordinates, median_filter)
from shapely.geometry import LineString, Point, Polygon, box

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from geo import ANCHOR, BOUNDS, CELL, COLS, ROWS, XS, ZS, cell, g2w, w2g  # noqa: E402

IN, OUT = sys.argv[1], sys.argv[2]
CITY = os.path.join(OUT, 'data', 'city')

# --------------------------------------------------------------------------
# Sources
# --------------------------------------------------------------------------

SOURCES = [
    ('dem', 'Copernicus DEM GLO-30 (ESA 2021), tile N41 E012', 'survey',
     'https://registry.opendata.aws/copernicus-dem/',
     'European Space Agency, Copernicus Global Digital Elevation Model, 30 m, doi 10.5270/ESA-c5d3d65. '
     'A radar surface model from 2011 to 2015: it sees roofs and tree tops, not the street. '
     'Heights are metres above the EGM2008 geoid. Rivers are flattened to their water level.'),
    ('osm', 'OpenStreetMap contributors, via Overture Maps release 2026-12-16.0', 'survey',
     'https://docs.overturemaps.org/',
     'Modern Tiber banks and island, building outlines (used to take buildings out of the radar surface) '
     'and the modern places used to position ancient features. Open Database Licence.'),
    ('anchor', 'Wikipedia, "Umbilicus urbis Romae", coordinates', 'synthesis',
     'https://en.wikipedia.org/wiki/Umbilicus_urbis_Romae',
     '41°53′33.82″N 12°29′4.44″E. Not a survey. The city plan asks for a surveyed anchor; '
     'replace this when one is to hand and rebuild the geography.'),
    ('casini2022', 'Casini, Pucci, Giannetti and Guida 2022, Tiber embankment walls', 'synthesis',
     'https://doi.org/10.1201/9781003308867-97',
     'F. Casini, A. Pucci, I. Giannetti, G. Guida, "Geotechnical and historical aspects on the collapse of the Tiber '
     'embankment walls in the centre of Roma (1870–1900)", Geotechnical Engineering for the Preservation of Monuments '
     'and Historic Sites III, 2022, 1206–1213. Embankment project approved 1875, works from 1877; a constant channel '
     'width of 100 m was proposed, with 70 m and 60 m for the branches at the island; standard water level 5 m above '
     'the zero of the Ripetta gauge.'),
    ('brock2021', 'Brock, Motta and Terrenato 2021, JRS 111, 1–30', 'excavation',
     'https://doi.org/10.1017/S0075435821000344',
     'A. L. Brock, L. Motta, N. Terrenato, "On the Banks of the Tiber: Opportunity and Transformation in Early Rome". '
     'Coring in the Forum Boarium: sixth-century BC channel base about 1 m below sea level and bank as low as 1 m above; '
     'the river then ran about 100 m east of its modern course and later moved west; mid-Republican ground about 9 m; '
     'first gravel surface of the Forum at 8.6 m; floods above 15 m by the first centuries BC and AD.'),
    ('marra2018', 'Marra et al. 2018, PLoS ONE 13(3) e0194838', 'excavation',
     'https://doi.org/10.1371/journal.pone.0194838',
     'F. Marra, L. Motta, A. L. Brock, P. Macrì, F. Florindo, L. Sadori, N. Terrenato, "Rome in its setting: Post-glacial '
     'aggradation history of the Tiber River alluvial deposits and tectonic origin of the Tiber Island". Forum Boarium '
     'floodplain at 6 to 8 m by the late third century BC, with fill to about 9 m.'),
    ('puzzilli2022', 'Puzzilli et al. 2022, Circus Maximus', 'excavation',
     'https://doi.org/10.1201/9781003308867-40',
     'L. M. Puzzilli and others, "Cultural Heritage sites conservation and management: The case of the Circus Maximus in '
     'Rome", Geotechnical Engineering for the Preservation of Monuments and Historic Sites III, 2022, 560–571. The '
     'original track lies up to 10 m below the present surface; remains of the central barrier lie 8 to 11 m down, '
     'at 10.5 to 7.5 m above sea level; modern fill is at 14.5 to 18.5 m.'),
    ('pantheon2020', 'Turismo Roma 2020, imperial pavement at the Pantheon', 'excavation',
     'https://www.turismoroma.it/en/news/pantheon-hadrians-imperial-pavement-comes-light',
     'Travertine paving of Hadrian\'s rebuilding found about 2.5 m below the road in Piazza della Rotonda. '
     'A news report of the Soprintendenza\'s find, not the excavation report.'),
    ('bersani2013', 'Bersani, Nisio and Pizzino 2013, Mem. Descr. Carta Geol. d\'It. 93, 409–438', 'synthesis',
     'https://development.isprambiente.gov.it/it/pubblicazioni/periodici-tecnici/memorie-descrittive-della-carta-geologica-ditalia/memdes_93_bersani.pdf',
     'P. Bersani, S. Nisio, L. Pizzino, "Acque mineralizzate, emissioni gassose e sismicità nell\'area compresa tra Roma '
     'e il litorale: dati storici e nuovi contributi". Spring of Juturna in the Forum emerging at about 9.9 m above sea '
     'level; the Tullianum spring; springs along the Spinon; the Sallustian springs feeding a stream that ran into the '
     'marsh of the Campus Martius.'),
    ('corazza2015', 'Corazza and Lombardi 2015, Acque Sotterranee, 71–73', 'synthesis',
     'https://doi.org/10.7343/AS-133-16-0160',
     'A. Corazza, L. Lombardi, "Le sorgenti storiche di Roma". Puts the Amnis Petronia between the Pincian and the '
     'Quirinal and the Spinon between the Capitoline and the Oppian.'),
    ('delmonte2016', 'Del Monte et al. 2016, Journal of Maps 12 (sup1), 178–189', 'synthesis',
     'https://doi.org/10.1080/17445647.2016.1187977',
     'M. Del Monte, M. D\'Orefice, G. M. Luberti, R. Marini, A. Pica, F. Vergari, "Geomorphological classification of '
     'urban landscapes: the case study of Rome (Italy)". Fill from a few metres on hilltops to about 30 m in valley '
     'bottoms; the Velia removed in 1932; the Capitoline–Quirinal saddle cut in Roman times; the Murcia valley stream.'),
    ('platner1929', 'Platner and Ashby 1929, A Topographical Dictionary of Ancient Rome', 'synthesis',
     'https://en.wikipedia.org/wiki/Velian_Hill',
     'S. B. Platner, T. Ashby, Oxford 1929. Entry "Velia" read in the copy reproduced on Wikipedia: a spur from the '
     'north side of the Palatine toward the Oppian (Dionysius 5.19); an early grave near the Arch of Titus at about '
     '28 m above sea level. Entries for the Petronia Amnis and the Stagnum Agrippae could not be opened and are cited '
     'from memory where the notes say so.'),
    ('dion5.19', 'Dionysius of Halicarnassus, Roman Antiquities 5.19', 'text', '',
     'The Velia as a fairly high and steep hill overlooking the Forum.'),
    ('cic.nd3.52', 'Cicero, De natura deorum 3.52', 'text',
     'https://penelope.uchicago.edu/Thayer/E/Roman/Texts/Cicero/de_Natura_Deorum/3A*.html',
     'The augurs\' litany names Tiberinus, Spino, Almo, Nodinus and other rivers near Rome. It does not say where they ran.'),
    ('festus.petronia', 'Festus, De verborum significatu, s.v. Petronia amnis and Cati fons', 'text', '',
     'Cited from memory, page numbers (296 and 39 Lindsay) to be checked: the Petronia is a stream flowing into the '
     'Tiber which magistrates cross after taking auspices when they have business in the Campus; it rises at the Cati fons.'),
    ('ov.fast2.491', 'Ovid, Fasti 2.491; Plutarch, Romulus 27.6', 'text',
     'https://en.wikipedia.org/wiki/Palus_Caprae',
     'The Goat Marsh in the Campus Martius, where Romulus vanished. Modern topographers put it in the hollow where the '
     'Pantheon was later built and have it fed by the Petronia Amnis.'),
    ('tac.ann15.37', 'Tacitus, Annals 15.37', 'text', '',
     'Nero\'s banquet on a raft on the Stagnum Agrippae in AD 64, the last dated mention of the lake.'),
    ('coarelli1977', 'Coarelli 1977, MEFRA 89.2, 807–846', 'synthesis',
     '',
     'F. Coarelli, "Il Campo Marzio occidentale. Storia e topografia". The standard reconstruction of the Stagnum '
     'Agrippae and Euripus. Not read for this work; cited as the reference the positions should be checked against.'),
    ('euripus.web', 'Rome and Art, "The Euripus, canal of Agrippa"', 'synthesis',
     'https://www.romeandart.eu/en/art-euripus-canal-agrippa.html',
     'The canal ran from the Stagnum across the Campus Martius toward the Tiber, partly on the line of Corso Vittorio '
     'Emanuele II, just over 3 m wide and about 1.70 m deep, with travertine quays. A popular summary; the excavation '
     'reports behind it were not seen.'),
    ('rg23', 'Augustus, Res Gestae 23; Frontinus, De aquaeductu 22; Cassius Dio 55.10', 'text',
     'https://en.wikipedia.org/wiki/Naumachia_of_Augustus',
     'The Naumachia across the Tiber, dug 1,800 by 1,200 Roman feet (about 533 by 355 m), with the Aqua Alsietina ending '
     'behind it. Dio, writing about AD 200 to 240, says traces could still be seen. Modern topographers put it on the '
     'plain of San Cosimato.'),
    ('rinne', 'Rinne, "Nolli\'s Tiber River"', 'synthesis',
     'https://web.stanford.edu/group/spatialhistory/nolli/rinne.html',
     'K. Rinne on the river in Nolli\'s map of 1748: unequal banks, beaches, mills and ports before the embankments.'),
    # Aqueducts. Their records are in data/city/aqueducts.js, entered through the editor,
    # not written by this script; the sources are listed here so that a rebuild keeps them.
    ('aq.frontinus', 'Frontinus, De aquaeductu urbis Romae (ed. and tr. Bennett, Loeb 1925)', 'text',
     'https://archive.org/details/frontinus-stratagems-aqueducts-loeb',
     'Written by the curator aquarum in AD 97 to 98. Used here: 5 (Appia: underground to the Salinae at the Porta Trigemina, with 60 paces on substructure and arches by the Porta Capena), 6 (Anio Vetus), 7 to 9 (Marcia, Tepula, Iulia), 10 (Virgo), 11 (Alsietina), 13 to 15 (Claudia, Anio Novus), 18 (order of the levels), 19 (Iulia above Tepula above Marcia on one arcade, underground to the Viminal Gate; the Rivus Herculaneus across the Caelian to above the Porta Capena), 20 (Claudia and Anio Novus end behind the Horti Pallantiani; the Arcus Neroniani from Spes Vetus over the Caelian to the temple of Claudius), 21 (Anio Vetus to inside the Porta Esquilina), 22 (arches of the Virgo from below the Horti Lucullani to the front of the Saepta; the Alsietina ends behind the Naumachia), 76 and 87 (Caelian and Aventine supply; the Marcia taken to the Aventine by Trajan). Read in the Loeb text. Chapter numbers are those of that edition.'),
    ('aq.ashby1935', 'Ashby 1935, The Aqueducts of Ancient Rome', 'synthesis',
     'https://archive.org/details/1935TheAqueductsOfAncientRomeThomasAshby',
     "T. Ashby, The Aqueducts of Ancient Rome, ed. I. A. Richmond, Oxford 1935. The course of every aqueduct inside the city, find by find, with Lanciani's Forma Urbis sheets and the levels of Reina, Corbellini and Ducci. Pages used: 52 to 54 (Appia), 83 to 86 (Anio Vetus), 145 to 156 (Marcia, Tepula, Iulia and their branches), 171 to 182 (Virgo), 183 to 189 (Alsietina), 243 to 251 (Arcus Caelimontani and the Palatine extension), 299 (aqueduct of Piazza Guglielmo Pepe), 305 to 306 (Traiana). Read as the scanned text at the Internet Archive, which has reading errors in places; figures taken from it should be checked against a printed copy."),
    ('aq.osm.aq', 'OpenStreetMap contributors, mapped aqueduct remains and streets in Rome, read 2026-12-20', 'survey',
     'https://www.openstreetmap.org/',
     'Outlines of the standing remains used as fixed points: the Marcia arcade reused by the Acqua Felice at Porta Tiburtina (way 345610052), the arches of Nero by the Scala Santa (way 200350823) and by Santo Stefano Rotondo (way 112174949), the Palatine arches on Via di San Gregorio (ways 131704036 and 131704118) and the Virgo arches in Via del Nazareno (way 1390965274). Also the modern streets and buildings that Ashby names when he places a find. Open Database Licence. A map made by volunteers, not an archaeological survey: positions are good to a few metres.'),
    ('aq.ltur', 'Steinby (ed.), Lexicon Topographicum Urbis Romae I, 1993, entries on the aquae', 'synthesis',
     '',
     'The standard modern entries on each aqueduct (Aqua Appia, Anio Vetus, Marcia, Tepula, Iulia, Virgo, Alsietina, Claudia, Anio Novus, Traiana, Arcus Caelimontani). Not read for this work: no copy was to hand. Cited as the reference these courses must be checked against, above all for finds made after 1935.'),
    ('aq.lanciani.fur', 'Lanciani, Forma Urbis Romae, Milan 1893 to 1901', 'survey',
     '',
     "The 1:1000 archaeological map on which Ashby's positions rest (sheets 1, 9, 15, 16 for the Virgo; 17, 18, 24 for the Marcia and Anio Vetus; 31, 32, 35, 36 for the Arcus Caelimontani; 35, 41 for the Appia and the Aventine). Not traced for this work: the lines here follow Ashby's wording, not the sheets. Tracing the sheets in the editor would tighten every underground line."),
    ('aq.schmolderveit', "Schmölder-Veit, Aqueducts for the Urbis Clarissimus Locus: the Palatine's water supply from Republican to Imperial times, The Waters of Rome 7, 2011", 'synthesis',
     'https://waters.iath.virginia.edu/Journal7SchmolderVeit.pdf',
     "The current account of the Claudia's extension to the Palatine, read in full on 2026-12-20. Used for its form (an open channel on a four-storey arcade, after Colini 1944 and Gismondi, against the siphon of Lanciani and Ashby), its levels (channel 62.39 m at the Arch of Dolabella, about 55 m over the Via Triumphalis, 53.3 m where it enters the reservoir by the Stadium exedra) and the sizes of the standing Palatine arches (piers 2.6 to 3.05 m, arches 6.45 to 7 m)."),
    # City walls. Their records are in data/city/walls.js and gates.js, entered through the
    # editor, not written by this script; the sources are listed here so that a rebuild keeps them.
    ('wl.pa', 'Platner and Ashby 1929, s.v. Murus Servii Tullii, 350–355', 'synthesis',
     'https://penelope.uchicago.edu/Thayer/E/Gazetteer/Places/Europe/Italy/Lazio/Roma/Rome/_Texts/PLATOP*/Murus_Servii_Tullii.html',
     'Read on 2026-12-20 in the LacusCurtius copy. The course: from the Tiber to the south-west corner of the Capitol, along the cliffs of the Capitol and Quirinal, south across the Esquiline tableland, across the valley between Oppius and Caelian, along the cliffs on the south-east and south of the Caelian, and back to the Tiber south of the Forum Boarium, with the Aventine taken in by the fourth-century rebuilding. Remains listed: Villa Spithoever at the head of Via delle Finanze (35 m, found 1907), the garden of the Ministry of Agriculture, Piazza dei Cinquecento, the north side of the Capitol above Vicolo della Rupe Tarpea, the Colonna garden, Palazzo Antonelli (an arch of 1.05 m that is not a gate), Piazza Manfredo Fanti, Via di Porta San Paolo. The agger between the Porta Collina and the Porta Esquilina, with the Porta Viminalis the only gate through it, remained a landmark long after it lost its purpose. Blocks of the rebuilding are Grotta Oscura tufa 51 to 68 cm high.'),
    ('wl.saflund', 'Säflund 1932, Le mura di Roma repubblicana', 'synthesis',
     '',
     'G. Säflund, Le mura di Roma repubblicana: saggio di archeologia romana, Lund 1932. The find-by-find survey on which every later map of the circuit rests. Not read for this work: no copy was to hand. Cited as the reference each stretch must be checked against.'),
    ('wl.coarelli', 'Coarelli 2007, Rome and Environs: An Archaeological Guide', 'synthesis',
     '',
     'F. Coarelli, tr. J. Clauss and D. Harmon, Berkeley 2007, chapter on the city walls. Not read for this work; the placing of the gates that have left no remains (Sanqualis at Largo Magnanapoli, Salutaris at Via della Dataria, Quirinalis at Via delle Quattro Fontane, Fontinalis by the tomb of Bibulus, Querquetulana by Santi Quattro Coronati, Naevia and Lavernalis on the Aventine) is cited from memory of it and of the consensus it reports.'),
    ('wl.dion', 'Dionysius of Halicarnassus, Roman Antiquities 4.13.5 and 9.68.3–4; Strabo 5.3.7', 'text',
     '',
     'Dionysius, writing under Augustus: the wall is hard to trace because of the buildings that surround it on many sides (4.13.5); the agger is about seven stadia long and 50 feet thick, with a ditch more than 100 feet wide and 30 deep in front (9.68). Strabo: the agger runs from the Colline to the Esquiline gate with the Viminal gate at its middle. Cited from Platner and Ashby and from memory, not re-read.'),
    ('wl.poets', 'Horace, Satires 1.8.14–15; Juvenal 3.11, 6.588, 8.43', 'text',
     '',
     "Horace: since Maecenas laid out his gardens one may live on a healthy Esquiline and stroll on the sunny agger. Juvenal, about AD 100 to 130: fortune-tellers work on the agger (6.588), a hired weaver lives under the windy agger (8.43), and the Porta Capena drips from the aqueduct that crosses it (3.11). They show the agger and the Porta Capena standing and in everyday use a century before the plan's date. Cited from memory."),
    ('wl.livy', 'Livy 6.32.1 and 7.20.9', 'text',
     '',
     'A wall of squared stone let out to contract by the censors in 378 BC, and work on walls and towers in 353 BC: the building of the circuit drawn here. As cited by Platner and Ashby.'),
    ('wl.cil', 'CIL VI 1384, 1385, 1106 and 960', 'text',
     '',
     "Inscriptions. 1384: the consuls Dolabella and Silanus rebuilt an arch by decree of the senate in AD 10, the travertine arch that stands at the Porta Caelimontana. 1385: the consuls Lentulus and Crispinus did the same in AD 2 at an arch found near Santa Maria in Cosmedin, commonly joined with the Porta Trigemina (cited from memory). 1106: the dedication to Gallienus cut on the Augustan arch of the Porta Esquilina in AD 262, later than the plan, so the arch is drawn without it. 960: the base of Trajan's Column, recording how high a hill was cut away for the forum."),
    ('wl.frank', 'Frank 1918, American Journal of Archaeology 22.2, 175–188', 'synthesis',
     'https://penelope.uchicago.edu/Thayer/E/Journals/AJA/22/2/Servian_Wall*.html',
     'T. Frank, "Notes on the Servian Wall", read on 2026-12-20. The Aventine stretch with its arch for artillery and later concrete, the arch in Palazzo Antonelli, the archway south of Santa Maria in Cosmedin built over with reticulate work in the late republic or early empire, and the tufas used.'),
    ('wl.wiseman', 'Wiseman 2021, Papers of the British School at Rome 89, 9–40', 'synthesis',
     'https://doi.org/10.1017/S0068246221000039',
     'T. P. Wiseman, "Walls, Gates and Stories: Detecting Rome\'s Riverside Defences". Only the abstract was read: how the wall ran along the river between the Aventine and the Capitol is still argued, against the accepted reading of Coarelli (Il Foro Boario, 1988), with a change of line proposed for 212 BC.'),
    ('wl.web', 'Wikipedia, "Servian Wall" and "Porta Caelimontana and Porta Querquetulana"; Turismo Roma, "Mura Serviane"; read 2026-12-20', 'synthesis',
     'https://en.wikipedia.org/wiki/Servian_Wall',
     "The order of the sixteen gates and the list of remains that can be visited: Piazza dei Cinquecento, Piazza Albania and Via di Sant'Anselmo, the Auditorium of Maecenas, Santa Sabina, Piazza Manfredo Fanti, Via Salandra and Via Carducci, Largo Magnanapoli and Palazzo Antonelli. Wall about 10 m high and 3.6 to 4 m thick, about 11 km round. Popular summaries, used for lists and not for positions."),
    # Landmarks. Their records are in data/city/landmarks.js, entered through the editor,
    # not written by this script; the sources are listed here so that a rebuild keeps them.
    ('lm.colosseum', 'Wikipedia, "Colosseum", coordinates of the building', 'synthesis',
     'https://en.wikipedia.org/wiki/Colosseum',
     'About 41.8902 N, 12.4922 E for the centre of the building. Cited from memory, not re-read: the page could not be reached from the tools used. Not a survey either way. Used to place the Colosseum model M14 until a surveyed outline is fitted in the editor.'),
]
SRC = {key: 'src-%04d' % (i + 1) for i, (key, *_) in enumerate(SOURCES)}


def ids(*keys):
    return [SRC[k] for k in keys]


# --------------------------------------------------------------------------
# Terrain choices
# --------------------------------------------------------------------------

# Metres of radar surface per unit of building cover. Regressing the surface
# on cover over flat ground gives 13 (Prati) to 21 (Campus Martius); one value
# is used for the whole map.
COVER_BIAS = 18.0
# Excavated ground (Forum, Palatine, Colosseum valley): the radar already sees
# the ancient surface there, and the ruins mapped as buildings are not roofs.
ARCHAEOLOGICAL = box(-40, -120, 700, 640)

WATER_ABOVE_BED = 3.0     # schematic depth of the Tiber mid-channel
BANK_FREEBOARD = 2.0      # bank top at the water's edge, above the water
BANK_SLOPE = 0.12         # rise of the restored bank per metre from the edge

# Via dei Fori Imperiali runs straight from Piazza Venezia to the Colosseum.
# The stretch below is the 1932 cut through the Velia.
VELIA_ROAD = ((-163, -341), (646, 273))
VELIA_T = (0.60, 0.86)
VELIA_HALF_WIDTH = 45

# Ancient valley floor of the Circus Maximus and Forum Boarium.
MURCIA_LEVEL = 9.5
FORUM_BOARIUM = Polygon([(-330, 240), (-150, 300), (-40, 560), (-150, 700), (-330, 640), (-440, 500), (-420, 330)])

# The Campus Martius plain, where ancient ground lies under later fill.
CAMPUS_MARTIUS = Polygon([(-1560, -1150), (-1420, -650), (-1200, -250), (-850, 20), (-470, 90), (-330, -150),
                          (-290, -520), (-260, -950), (-300, -1560), (-1250, -1560)])
PANTHEON_FORECOURT = (-642, -725)   # Piazza della Rotonda
LARGO_ARGENTINA = (-642, -366)      # the open excavation of the Area Sacra

# --------------------------------------------------------------------------
# Named geography
# --------------------------------------------------------------------------

# name, type, x, z, snap ('high', 'low' or None), grade, source keys, short description, notes
LANDFORMS = [
    ('Arx', 'hill', -115, -137, 'high', 'B', ['dem', 'osm'],
     'Northern summit of the Capitoline hill.',
     'Northern summit of the Capitoline, at Santa Maria in Aracoeli.'),
    ('Capitolium', 'hill', -237, -20, 'high', 'B', ['dem', 'osm'],
     'Southern summit of the Capitoline hill.',
     'Southern summit of the Capitoline, at Piazzale Caffarelli.'),
    ('Palatium', 'hill', 211, 380, 'high', 'B', ['dem', 'osm'],
     'The Palatine hill.',
     'The Palatine.'),
    ('Aventinus', 'hill', -427, 1003, 'high', 'B', ['dem', 'osm'],
     'The Aventine hill.',
     'The Aventine, at Santa Sabina and Sant\'Alessio.'),
    ('Caelius', 'hill', 934, 847, 'high', 'B', ['dem', 'osm'],
     'The Caelian hill.',
     'The Caelian.'),
    ('Oppius', 'spur', 948, 92, 'high', 'B', ['dem', 'osm'],
     'Southern spur of the Esquiline.',
     'Southern spur of the Esquiline, at the Parco del Colle Oppio.'),
    ('Cispius', 'spur', 1156, -541, 'high', 'B', ['dem', 'osm'],
     'Northern spur of the Esquiline.',
     'Northern spur of the Esquiline, at Santa Maria Maggiore.'),
    ('Viminalis', 'hill', 787, -771, 'high', 'B', ['dem', 'osm'],
     'The Viminal hill.',
     'The Viminal, at Piazza del Viminale.'),
    ('Quirinalis', 'hill', 285, -953, 'high', 'B', ['dem', 'osm'],
     'The Quirinal hill.',
     'The Quirinal, at the gardens of the Quirinal Palace.'),
    ('Ianiculum', 'hill', -1947, 118, 'high', 'B', ['dem', 'osm'],
     'The Janiculum ridge west of the river.',
     'The Janiculum ridge west of the river, at the Piazzale Garibaldi.'),
    ('Velia', 'saddle', 430, 110, None, 'C', ['platner1929', 'dion5.19', 'delmonte2016'],
     'The ridge between the Palatine and the Oppian.',
     'The ridge between Palatine and Oppian, cut away in 1932 for the Via dell\'Impero. Restored in the terrain only '
     'as high as the ground that survives on both sides, so the true crest was probably higher.'),
    ('Vallis Murcia', 'valley', 102, 760, 'low', 'B', ['puzzilli2022', 'delmonte2016'],
     'The valley of the Circus Maximus, between the Palatine and the Aventine.',
     'The valley of the Circus Maximus between Palatine and Aventine.'),
    ('Velabrum', 'valley', -117, 346, 'low', 'B', ['brock2021', 'osm'],
     'The low ground between the Capitoline, the Palatine and the river.',
     'The low ground between Capitoline, Palatine and the river, at San Giorgio in Velabro.'),
    ('Subura', 'valley', 524, -242, 'low', 'B', ['dem', 'osm'],
     'The valley between the Viminal, the Cispian and the Oppian.',
     'The valley between the Viminal, Cispian and Oppian, at Piazza della Madonna dei Monti. Later fill here has not '
     'been removed from the terrain.'),
    ('Campus Martius', 'plain', -800, -800, None, 'B', ['dem', 'osm'],
     'The river plain north of the Capitoline.',
     'The river plain north of the Capitoline.'),
    ('Insula Tiberina', 'island', -606, 232, None, 'B', ['osm', 'marra2018'],
     'The Tiber Island.',
     'The Tiber Island.'),
    ('Lacus Iuturnae', 'spring', 100, 115, None, 'B', ['bersani2013'],
     'Spring and basin of Juturna beside the Temple of Castor.',
     'Spring and basin of Juturna beside the Temple of Castor. The height is the emergence of the spring, about 9.9 m, '
     'not the terrain. Position typed by hand, good to about 20 m.'),
    ('Tullianum', 'spring', 2, -46, None, 'B', ['bersani2013', 'osm'],
     'The spring in the lower chamber of the Carcer.',
     'The spring in the lower chamber of the Carcer, at the Mamertine prison.'),
    # a mound is made ground: the game lays sherds on it (src/world/groundcover.js) and keeps farm plots off it
    ('Mons Testaceus', 'mound', -782, 1836, 'high', 'C', ['dem', 'osm'],
     'The hill of broken oil jars behind the river port.',
     'Monte Testaccio: a heap of the sherds of oil jars emptied at the river port, still in use in AD 211. Its place and '
     'height are those of the hill today, as the radar surface shows it; how far the heap reached in AD 211 is not known.'),
]

# name, type, state, width, waypoints routed along the lowest ground, grade, source keys, short description, notes
EURIPUS_HEAD = [(-846, -424), (-934, -425), (-955, -436.5), (-1054.9, -433.9)]  # from the lake, south of the Odeon of Domitian
EURIPUS = [EURIPUS_HEAD[0], (-1083, -433), (-1380, -640), (-1649.9, -909.9)]
WATERCOURSES = [
    ('Cloaca Maxima', 'sewer', 'covered', 3.0, [(560, -300), (150, -20), (60, 60), (-90, 330), (-330, 440)], 'C',
     ['brock2021', 'bersani2013', 'corazza2015', 'cic.nd3.52'],
     'The stream of the Subura, Forum and Velabrum, running to the Tiber in the great sewer.',
     'The stream of the Subura, Forum and Velabrum, running in the great sewer by AD 211. Drawn along the valley floor '
     'of the terrain from the Subura to the river below the Pons Aemilius, not from a survey of the sewer. Some modern '
     'writers call the stream the Spinon; Cicero gives the name without a place. Width is nominal.'),
    ('Petronia Amnis', 'stream', 'covered', 2.0, [(120, -620), (-250, -560), (-642, -690), (-800, -420), (-900, 60)], 'C',
     ['festus.petronia', 'ov.fast2.491', 'corazza2015'],
     'Stream from the Quirinal across the Campus Martius to the Tiber, taken to run in a drain by AD 211.',
     'Stream from the Cati fons on the west slope of the Quirinal across the Campus Martius to the Tiber, feeding the '
     'Palus Caprae. Its line is not known: drawn from the Quirinal through the Pantheon hollow to the river above the '
     'island. Corazza and Lombardi instead put it between the Pincian and the Quirinal. Assumed to run in a drain by '
     'AD 211. Width is nominal.'),
    ('', 'stream', 'covered', 2.0, [(1100, 330), (640, 300), (430, 640), (330, 880)], 'C', ['dem', 'delmonte2016'],
     'Stream of the Colosseum valley, in a drain since the valley was built over. Its ancient name is not recorded.',
     'Stream of the Colosseum valley, running between Palatine and Caelian into the Vallis Murcia. Its ancient name is '
     'not recorded. Drawn along the valley floor of the terrain. In a drain since the valley was built over.'),
    ('', 'stream', 'covered', 3.0, [(330, 880), (102, 760), (-150, 600), (-360, 560)], 'C', ['puzzilli2022', 'delmonte2016', 'cic.nd3.52'],
     'Stream of the Vallis Murcia, carried under the Circus Maximus to the Tiber.',
     'Stream of the Vallis Murcia, carried under the Circus Maximus to the Tiber. Sometimes identified with the Nodinus '
     'of Cicero\'s list, which is a guess. Drawn along the valley floor of the terrain. Width is nominal.'),
    ('', 'stream', 'covered', 2.0, [(700, -1300), (339, -1227), (-150, -1050), (-500, -900)], 'C', ['bersani2013', 'dem'],
     'Stream of the valley between the Quirinal and the Pincian, fed by the Sallustian springs.',
     'Stream of the valley between the Quirinal and the Pincian, fed by the Sallustian springs and running into the '
     'low ground of the Campus Martius. Modern writers call it the Aqua Sallustiana. Drawn along the valley floor of '
     'the terrain as far as the plain.'),
    # The Euripus in three stretches; an open one is built by src/world/canals.js.
    ('Euripus', 'canal', 'open', 3.3, EURIPUS_HEAD, 'C', ['euripus.web', 'coarelli1977', 'osm'],
     'Agrippa\'s canal from the Stagnum to the Tiber.',
     'Agrippa\'s canal from the Stagnum to the Tiber, drawn as straight runs past the Palazzo della Cancelleria, where a stretch is preserved, and along Corso Vittorio Emanuele II. '
     'The open channel leaving the Stagnum: about 3.3 m wide between walls, as found; the level is an estimate. '
     'Nothing records when it went out of use, so it is assumed in use in AD 211.'),
    ('Euripus', 'canal', 'covered', 3.3, [(-1054.9, -433.9)] + EURIPUS[1:3] + [(-1609.6, -869.6)], 'C', ['euripus.web', 'coarelli1977', 'osm'],
     'Agrippa\'s canal from the Stagnum to the Tiber.',
     'Agrippa\'s canal from the Stagnum to the Tiber, drawn as straight runs past the Palazzo della Cancelleria, where a stretch is preserved, and along Corso Vittorio Emanuele II. '
     'Drawn covered here, against the sources, which call the canal open: the terrain still carries the later rise of the ground (up to 27 m) and the quarter is laid out over it. Open this stretch when that ground is lowered. '
     'Nothing records when it went out of use, so it is assumed in use in AD 211.'),
    ('Euripus', 'canal', 'open', 3.3, [(-1609.6, -869.6), EURIPUS[3]], 'C', ['euripus.web', 'coarelli1977', 'osm'],
     'Agrippa\'s canal from the Stagnum to the Tiber.',
     'Agrippa\'s canal from the Stagnum to the Tiber, drawn as straight runs past the Palazzo della Cancelleria, where a stretch is preserved, and along Corso Vittorio Emanuele II. '
     'The last open stretch, from the foot of the rise to the river beside the Pons Neronianus. The mouth is an estimate. '
     'Nothing records when it went out of use, so it is assumed in use in AD 211.'),
]

TIBER_DESCRIPTION = 'The Tiber, drawn in its modern embanked channel until the ancient banks are entered.'

# name, type, state, polygon, grade, source keys, short description, notes
STAGNUM = Polygon([(-846, -622), (-700, -622), (-700, -416), (-846, -416)])
STEPS = {'Stagnum Agrippae': [0]}  # the edges with steps down to the water, of the outline as written
WATERS = [
    ('Stagnum Agrippae', 'basin', 'open', STAGNUM, 'C', ['tac.ann15.37', 'coarelli1977', 'osm'],
     'Agrippa\'s lake west of his baths, with steps down to the water on its north side.',
     "Agrippa's lake west of his baths. The south shore is the line on the marble plan (fragment 39ac) north of the street along the Hall of the Hundred Columns; the north shore is where steps and a wall were found at Piazza di Sant'Eustachio. The west and east shores are estimates, kept clear of the Odeon of Domitian and the Baths of Agrippa; modern estimates of the size run from about 210 by 90 m to 240 by 190 m. That the steps ran along the whole north side is a guess. Last mentioned in AD 64; nothing records its end, so it is assumed open in AD 211."),
    ('Palus Caprae', 'marsh', 'gone', Point(-642, -690).buffer(150, 6), 'C', ['ov.fast2.491', 'festus.petronia'],
     'The Goat Marsh, in the hollow where the Pantheon was later built, drained by the Augustan period.',
     'The Goat Marsh, in the hollow where the Pantheon was later built. Drained by the Augustan period. The outline is '
     'a 150 m circle on the Pantheon, to mark the place only.'),
    ('Naumachia Augusti', 'basin', 'gone', box(-1248 - 177.5, 605 - 266.5, -1248 + 177.5, 605 + 266.5), 'C', ['rg23', 'osm'],
     'Augustus\' basin for sea battles, 1,800 by 1,200 Roman feet, out of use and largely filled by AD 211.',
     'Augustus\' basin for sea battles, 1,800 by 1,200 Roman feet. Drawn at that size centred on Piazza di San Cosimato '
     'with its long side north to south; the true position and orientation are not known. Out of use and largely '
     'filled by AD 211, when Dio says traces could still be seen.'),
]

# --------------------------------------------------------------------------
# Helpers
# --------------------------------------------------------------------------

TR = affine.Affine(CELL, 0, BOUNDS['minX'] - CELL / 2, 0, CELL, BOUNDS['minZ'] - CELL / 2)
X, Z = np.meshgrid(XS, ZS)
MAP = box(BOUNDS['minX'], BOUNDS['minZ'], BOUNDS['maxX'], BOUNDS['maxZ'])


def to_world(geom):
    return shapely.transform(geom, lambda c: np.column_stack(g2w(c[:, 1], c[:, 0])))


def raster(geoms, scale=1, touched=False, values=None):
    tr = TR * affine.Affine.scale(1 / scale)
    shapes = list(zip(geoms, values)) if values is not None else list(geoms)
    if not shapes:
        return np.zeros((ROWS * scale, COLS * scale))
    return rasterio.features.rasterize(shapes, out_shape=(ROWS * scale, COLS * scale), transform=tr, fill=0,
                                       default_value=1, dtype='float32', all_touched=touched)


def fill(a, hole):
    """Replaces the cells of `hole` by linear interpolation from the rest."""
    if not hole.any():
        return a
    jj, ii = np.nonzero(~hole)
    J, I = np.nonzero(hole)
    v = griddata((jj, ii), a[~hole], (J, I), method='linear')
    n = griddata((jj, ii), a[~hole], (J, I), method='nearest')
    out = a.copy()
    out[J, I] = np.where(np.isnan(v), n, v)
    return out


def smoothstep(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


def signed_distance(mask):
    """Metres outside (positive) or inside (negative) a cell mask."""
    return (distance_transform_edt(~mask) - distance_transform_edt(mask)) * CELL


def sample(grid, x, z):
    fx = (np.asarray(x, float) - BOUNDS['minX']) / CELL
    fz = (np.asarray(z, float) - BOUNDS['minZ']) / CELL
    return map_coordinates(grid, [np.atleast_1d(fz), np.atleast_1d(fx)], order=1, mode='nearest')


def route(height, a, b):
    """Path from a to b over the grid that keeps to low ground (Dijkstra)."""
    (ai, aj), (bi, bj) = cell(*a), cell(*b)
    lo = float(height.min())
    dist = {(ai, aj): 0.0}
    prev = {}
    heap = [(0.0, ai, aj)]
    while heap:
        d, i, j = heapq.heappop(heap)
        if (i, j) == (bi, bj):
            break
        if d > dist.get((i, j), 1e30):
            continue
        for di in (-1, 0, 1):
            for dj in (-1, 0, 1):
                ni, nj = i + di, j + dj
                if (di or dj) and 0 <= ni < COLS and 0 <= nj < ROWS:
                    climb = max(0.0, height[nj, ni] - height[j, i])
                    step = np.hypot(di, dj) * (1 + (height[nj, ni] - lo) / 6.0 + 4 * climb)
                    nd = d + step
                    if nd < dist.get((ni, nj), 1e30):
                        dist[(ni, nj)] = nd
                        prev[(ni, nj)] = (i, j)
                        heapq.heappush(heap, (nd, ni, nj))
    path = [(bi, bj)]
    while path[-1] != (ai, aj):
        path.append(prev[path[-1]])
    path.reverse()
    return [(float(XS[i]), float(ZS[j])) for i, j in path]


def ring(poly, tolerance=0.0):
    """Outer ring of a polygon as rounded [x, z] pairs, without the closing point."""
    if tolerance:
        poly = poly.simplify(tolerance)
    return [[round(x, 1), round(z, 1)] for x, z in list(poly.exterior.coords)[:-1]]


# --------------------------------------------------------------------------
# 1. Modern ground from the radar surface
# --------------------------------------------------------------------------

with rasterio.open(os.path.join(IN, 'cop30.tif')) as ds:
    lat, lon = w2g(X, Z)
    col, row = ~ds.transform * (lon, lat)
    surface = map_coordinates(ds.read(1), [row - 0.5, col - 0.5], order=1)

buildings = []
big = []
for r in pq.read_table(os.path.join(IN, 'bld.parquet'), columns=['geometry', 'height']).to_pylist():
    g = to_world(shapely.from_wkb(r['geometry']))
    if g.geom_type not in ('Polygon', 'MultiPolygon'):
        continue
    tall = (r['height'] or 0) > 30
    inside = g.centroid.within(ARCHAEOLOGICAL)
    if not inside:
        buildings.append(g)
    # Very large or very tall buildings stand far above any street-level
    # average, so the ground under them is taken from their surroundings.
    if tall or (g.area > 4000 and not inside):
        big.append(g)
cover = raster(buildings, scale=2).reshape(ROWS, 2, COLS, 2).mean(axis=(1, 3))
hole = binary_dilation(raster(big, touched=True) > 0, iterations=2)

river_geo = [shapely.from_wkb(r['geometry']) for r in pq.read_table(os.path.join(IN, 'water.parquet')).to_pylist()
             if r['subtype'] == 'river' and shapely.from_wkb(r['geometry']).geom_type in ('Polygon', 'MultiPolygon')]
river = shapely.ops.unary_union([to_world(g) for g in river_geo]).intersection(MAP)
river = max(river.geoms, key=lambda g: g.area) if river.geom_type == 'MultiPolygon' else river
in_river = raster([river], touched=False) > 0
water_level = float(np.median(surface[in_river & (distance_transform_edt(in_river) * CELL > 25)]))

ground = surface - COVER_BIAS * gaussian_filter(np.where(hole, 0, cover), 2.5)
# The water surface must not drag the banks down when the ground is smoothed.
ground = fill(ground, hole | binary_dilation(in_river, iterations=3))
ground = median_filter(ground, size=5, mode='nearest')
fine = gaussian_filter(ground, 1.5)
broad = gaussian_filter(ground, 8)
gz, gx = np.gradient(broad, CELL)
plain = gaussian_filter(np.clip((0.035 - np.hypot(gx, gz)) / 0.02, 0, 1), 2)
plain *= 1 - smoothstep((40 - signed_distance(raster([ARCHAEOLOGICAL]) > 0)) / 40)   # keep excavated detail
modern = fine * (1 - plain) + broad * plain

# --------------------------------------------------------------------------
# 2. Back to AD 211
# --------------------------------------------------------------------------

ancient = modern.copy()
controls = []

# 2a. The Velia: close the 1932 cut level with the ground on both sides.
(ax, az), (bx, bz) = VELIA_ROAD
p0 = (ax + (bx - ax) * VELIA_T[0], az + (bz - az) * VELIA_T[0])
p1 = (ax + (bx - ax) * VELIA_T[1], az + (bz - az) * VELIA_T[1])
cut = raster([LineString([p0, p1]).buffer(VELIA_HALF_WIDTH, cap_style='flat')], touched=True) > 0
bridged = gaussian_filter(fill(ancient, cut), 1.5)
w = smoothstep((30 - signed_distance(cut)) / 30)
before = float(ancient[cut].mean())
ancient = np.maximum(ancient, ancient * (1 - w) + bridged * w)
controls.append({
    'name': 'Velia restored', 'kind': 'raise', 'at': [round((p0[0] + p1[0]) / 2), round((p0[1] + p1[1]) / 2)],
    'change': round(float(ancient[cut].mean()) - before, 1), 'level': round(float(ancient[cut].max()), 1),
    'sourceIds': ids('platner1929', 'dion5.19', 'delmonte2016'),
    'notes': 'The cutting of Via dei Fori Imperiali between the Basilica of Maxentius and the Colosseum, 90 m wide, '
             'is filled level with the ground surviving on both sides. This is the least the ridge can have been. '
             'No surveyed crest height was found; an early grave near the Arch of Titus lay at about 28 m.',
})

# 2b. Vallis Murcia and Forum Boarium: down to the ancient valley floor.
circus = None
for r in pq.read_table(os.path.join(IN, 'landuse.parquet')).to_pylist():
    if (r['names'] or {}).get('primary') == 'Circo Massimo':
        circus = to_world(shapely.from_wkb(r['geometry']))
valley = shapely.ops.unary_union([circus.buffer(20), FORUM_BOARIUM, LineString([(-60, 600), (-150, 560)]).buffer(90)])
d = signed_distance(raster([valley], touched=True) > 0)
w = smoothstep((60 - d) / 120)          # 1 well inside, 0 at 60 m outside
lowered = np.minimum(ancient, ancient * (1 - w) + MURCIA_LEVEL * w)
i, j = cell(*circus.centroid.coords[0])
controls.append({
    'name': 'Vallis Murcia and Forum Boarium lowered', 'kind': 'lower', 'at': [round(float(XS[i])), round(float(ZS[j]))],
    'change': round(float(lowered[j, i] - ancient[j, i]), 1), 'level': MURCIA_LEVEL,
    'sourceIds': ids('puzzilli2022', 'brock2021', 'marra2018'),
    'notes': 'The floor of the Circus Maximus (the modern park outline) and the Forum Boarium is set to 9.5 m: the '
             'circus track lies up to 10 m under a surface at 18.5 m with the barrier at 7.5 to 10.5 m, and '
             'mid-Republican ground in the Forum Boarium is at about 9 m. The imperial level of the Forum Boarium '
             'may be a metre or two higher. Blended into the modern ground over 60 m.',
})
ancient = lowered

# 2c. Campus Martius: take off later fill, from the two places where the
# ancient level can be read.
i, j = cell(*LARGO_ARGENTINA)
window = (np.hypot(X - LARGO_ARGENTINA[0], Z - LARGO_ARGENTINA[1]) < 45)
pit = float(surface[window].min())
ring_ = (np.hypot(X - LARGO_ARGENTINA[0], Z - LARGO_ARGENTINA[1]) > 90) & (np.hypot(X - LARGO_ARGENTINA[0], Z - LARGO_ARGENTINA[1]) < 160)
street = float(np.median(modern[ring_]))
points = [(PANTHEON_FORECOURT, -2.5), (LARGO_ARGENTINA, min(0.0, pit - street))]
num = np.zeros_like(ancient)
den = np.zeros_like(ancient)
for (px, pz), delta in points:
    wgt = 1 / (np.hypot(X - px, Z - pz) ** 2 + 50 ** 2)
    num += wgt * delta
    den += wgt
delta = num / den
d = signed_distance(raster([CAMPUS_MARTIUS], touched=True) > 0)
w = smoothstep(-d / 150) * smoothstep((26 - modern) / 4)     # only the plain, fading at its edges and on rising ground
ancient = ancient + delta * w
controls.append({
    'name': 'Pantheon forecourt', 'kind': 'lower', 'at': list(PANTHEON_FORECOURT), 'change': -2.5,
    'sourceIds': ids('pantheon2020'),
    'notes': 'Hadrianic paving about 2.5 m below the road in Piazza della Rotonda.',
})
controls.append({
    'name': 'Area Sacra di Largo Argentina', 'kind': 'lower', 'at': list(LARGO_ARGENTINA), 'change': round(pit - street, 1),
    'level': round(pit, 1), 'sourceIds': ids('dem'),
    'notes': 'The open excavation reads %.1f m in the elevation model against about %.1f m for the streets around it. '
             'A 30 m radar cell mixes the pit with its edges, so the paving is at or below this.' % (pit, street),
})
controls.append({
    'name': 'Campus Martius plain', 'kind': 'lower', 'at': [-800, -800],
    'change': round(float((delta * w)[w > 0.5].mean()), 1), 'sourceIds': ids('pantheon2020', 'dem', 'delmonte2016'),
    'notes': 'Between the two readings above the fill is interpolated by distance and removed from the whole plain '
             'below 26 m. Two points are a thin basis: north of the Pantheon the fill is known to be deeper '
             '(the Horologium and Ara Pacis lie several metres down) and that is not yet in the terrain.',
})

# 2d. The Tiber: natural banks instead of the embankment walls, and a bed.
out = distance_transform_edt(~in_river) * CELL
inn = distance_transform_edt(in_river) * CELL
bank = water_level + BANK_FREEBOARD + BANK_SLOPE * np.maximum(out - CELL / 2, 0)
ancient = np.where(in_river, ancient, np.minimum(ancient, bank))
bed = water_level - np.minimum(WATER_ABOVE_BED, 0.5 + 0.15 * inn)
ancient = np.where(in_river, bed, ancient)
controls.append({
    'name': 'Tiber banks and bed', 'kind': 'lower', 'at': [-600, 300], 'level': round(water_level, 1),
    'sourceIds': ids('dem', 'osm', 'casini2022', 'brock2021'),
    'notes': 'Water level %.1f m, as the elevation model flattens the river; this agrees with the standard level of '
             '5 m on the Ripetta gauge used for the embankments. The outline is the modern embanked channel. The '
             'embankment walls of 1877 onward are replaced by a bank that starts 2 m above the water and rises 12 cm '
             'per metre until it meets the ground, and the bed is cut to 3 m below the water. Both are schematic: '
             'neither the ancient bank line, nor the quays, nor the bed has been surveyed into the plan.' % water_level,
})

heights = np.round(ancient, 1)

# --------------------------------------------------------------------------
# 3. Records
# --------------------------------------------------------------------------

sources = [{'id': SRC[key], 'ref': ref, 'kind': kind, **({'url': url} if url else {}), 'notes': notes}
           for key, ref, kind, url, notes in SOURCES]

# The Tiber, cut into reaches so that no polygon needs a hole for the island.
centre = None
for r in pq.read_table(os.path.join(IN, 'water.parquet')).to_pylist():
    g = shapely.from_wkb(r['geometry'])
    if r['subtype'] == 'river' and g.geom_type == 'LineString' and (r['names'] or {}).get('primary') == 'Tevere':
        g = to_world(g).intersection(MAP.buffer(300))
        if not g.is_empty and (centre is None or g.length > centre.length):
            centre = g if g.geom_type == 'LineString' else max(g.geoms, key=lambda s: s.length)
pieces = [river.simplify(2.0)]
island = [Polygon(h) for h in pieces[0].interiors]
stations = list(np.arange(150, centre.length, 320))
stations += [centre.project(h.centroid) for h in island]
for s in sorted(stations):
    a, b = centre.interpolate(s - 5), centre.interpolate(s + 5)
    nx, nz = -(b.y - a.y) / 10, (b.x - a.x) / 10
    m = centre.interpolate(s)
    blade = LineString([(m.x - nx * 260, m.y - nz * 260), (m.x + nx * 260, m.y + nz * 260)])
    nxt = []
    for p in pieces:
        parts = shapely.ops.split(p, blade).geoms if p.intersects(blade) else [p]
        nxt += [q for q in parts if q.geom_type == 'Polygon' and q.area > 50]
    pieces = nxt
assert all(len(p.interiors) == 0 for p in pieces), 'a Tiber reach still has a hole'
pieces.sort(key=lambda p: centre.project(p.centroid))

waters = []
for n, p in enumerate(pieces):
    waters.append({
        'id': 'wat-%04d' % (len(waters) + 1), 'polygon': ring(p), 'name': 'Tiberis', 'type': 'river', 'state': 'open',
        'surface': round(water_level, 1), 'category': 'water', 'description': TIBER_DESCRIPTION, 'grade': 'C', 'sourceIds': ids('osm', 'dem', 'casini2022', 'brock2021'),
        'notes': 'Reach %d of %d, north to south. The outline is the modern embanked channel, regularised from 1877 '
                 'to about 100 m. The ancient banks, quays and wharves are not yet drawn, so this is grade C until '
                 'they are entered from excavation.' % (n + 1, len(pieces)),
    })
for name, typ, state, poly, grade, src, description, notes in WATERS:
    rec = {'id': 'wat-%04d' % (len(waters) + 1), 'polygon': ring(poly), 'name': name, 'type': typ, 'state': state,
           'category': 'water', 'description': description, 'grade': grade, 'sourceIds': ids(*src), 'notes': notes}
    if name in STEPS:
        rec['stepsEdges'] = STEPS[name]
    waters.append(rec)

land = np.where(in_river, 1e3, ancient)      # streams stay out of the river until their last point
watercourses = []
for name, typ, state, width, way, grade, src, description, notes in WATERCOURSES:
    if name == 'Euripus':       # straight runs, not routed down a valley
        pts = way
    else:
        pts = []
        for a, b in zip(way[:-1], way[1:]):
            leg = route(land, a, b)
            pts += leg if not pts else leg[1:]
        # Round off the grid's staircase before thinning the line.
        arr = np.array(pts)
        for _ in range(3):
            arr[1:-1] = (arr[:-2] + 2 * arr[1:-1] + arr[2:]) / 4
        pts = list(LineString(arr).simplify(4).coords)
    rec = {'id': 'wc-%04d' % (len(watercourses) + 1), 'points': [[round(x, 1), round(z, 1)] for x, z in pts]}
    if name:
        rec['name'] = name
    rec.update({'type': typ, 'state': state, 'width': width, 'category': 'water', 'description': description,
                'grade': grade, 'sourceIds': ids(*src), 'notes': notes})
    watercourses.append(rec)

landforms = []
for name, typ, x, z, snap, grade, src, description, notes in LANDFORMS:
    if snap:
        near = np.hypot(X - x, Z - z) <= 60
        pick = np.where(near, ancient if snap == 'high' else -ancient, -1e9)
        j, i = np.unravel_index(np.argmax(pick), pick.shape)
        x, z = float(XS[i]), float(ZS[j])
    rec = {'id': 'lf-%04d' % (len(landforms) + 1), 'position': [round(x, 1), round(z, 1)], 'name': name, 'type': typ}
    if name == 'Lacus Iuturnae':
        rec['elevation'] = 9.9
    elif typ != 'spring':       # a spring's level is not the 10 m terrain's to give
        rec['elevation'] = round(float(sample(ancient, x, z)[0]), 1)
    rec.update({'category': 'terrain', 'description': description, 'grade': grade, 'sourceIds': ids(*src), 'notes': notes})
    landforms.append(rec)

terrain = {
    'originX': BOUNDS['minX'], 'originZ': BOUNDS['minZ'], 'cellSize': CELL, 'cols': COLS, 'rows': ROWS,
    'datum': 'Metres above mean sea level (EGM2008 geoid).',
    'grade': 'C',
    'sourceIds': ids('dem', 'osm', 'puzzilli2022', 'brock2021', 'marra2018', 'pantheon2020', 'platner1929', 'delmonte2016', 'casini2022'),
    'notes': 'Ground of AD 211 at 10 m spacing. Made from the Copernicus 30 m radar surface by taking out building '
             'cover (%.0f m per unit of cover, and interpolation under very large buildings), then changed where the '
             'ancient ground is known: see controls. Expect errors of 3 to 5 m in built-up areas, because the radar '
             'saw roofs. Hilltops and open excavated ground (Forum, Palatine, Colosseum valley, Circus) are better. '
             'Not yet lowered for want of levels: Trastevere, the Subura, the northern Campus Martius, and the valleys '
             'filled in the nineteenth century under Via Nazionale, Via Cavour and Piazza Barberini.' % COVER_BIAS,
    'controls': controls,
    'heights': [float(v) for v in heights.ravel()],
}

# --------------------------------------------------------------------------
# 4. Write the plan files, in the format of Rome.schema.serialize
# --------------------------------------------------------------------------


def dump(v):
    return json.dumps(v, ensure_ascii=False, separators=(',', ':'))


def write_list(name, records):
    body = '[\n' + ',\n'.join(dump(r) for r in records) + ('\n' if records else '') + ']'
    with open(os.path.join(CITY, name + '.js'), 'w', encoding='utf-8') as f:
        f.write('Rome.data.define(%s, %s);\n' % (json.dumps(name), body))


def read_define(name):
    text = open(os.path.join(CITY, name + '.js'), encoding='utf-8').read()
    return json.loads(text[text.index(',') + 1:text.rindex(')')])


existing = [s for s in read_define('sources') if s['id'] not in set(SRC.values())]
assert not existing, 'sources.js already holds other sources; merge by hand so that ids do not clash'
write_list('sources', sources)
write_list('waters', waters)
write_list('watercourses', watercourses)
write_list('landforms', landforms)
with open(os.path.join(CITY, '..', '..', 'tools', 'ground', 'base.js'), 'w', encoding='utf-8') as f:
    f.write('Rome.data.define("terrain", %s);\n' % dump(terrain))

config = read_define('config')
config['anchor'] = {'name': 'Umbilicus Urbis Romae', 'lat': ANCHOR[0], 'lon': ANCHOR[1]}
config['bounds'] = dict(BOUNDS)
with open(os.path.join(CITY, 'config.js'), 'w', encoding='utf-8') as f:
    f.write('Rome.data.define("config", {\n' + ',\n'.join('%s: %s' % (json.dumps(k), json.dumps(v)) for k, v in config.items()) + '\n});\n')

np.save(os.path.join(IN, 'modern.npy'), modern)
np.save(os.path.join(IN, 'ancient.npy'), ancient)
print('water level %.2f m, %d Tiber reaches, heights %.1f to %.1f m' % (water_level, len(pieces), heights.min(), heights.max()))
for c in controls:
    print('  %-42s change %s level %s' % (c['name'], c.get('change'), c.get('level')))
for r in landforms:
    print('  %-16s %-7s %7.0f %7.0f  %s m' % (r['name'], r['type'], r['position'][0], r['position'][1], r.get('elevation')))
for r in watercourses:
    print('  %-16s %d points' % (r.get('name', '(unnamed)'), len(r['points'])))
