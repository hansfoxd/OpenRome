"""What everybody wears. The names of the colours are those of src/render/garments.js (WOOL, SKIN, HAIR), the heads its HEADS.

    put(name, wear, tunic, cloak, head, hair, skin, trim)

wear: 'toga', 'mantle' (a cloak wound round the hips, the chest in the tunic), 'tunic', or 'fallen' (Caesar's toga, off one shoulder)."""
W = {}
STATUES = ('pompey', 'minerva', 'jupiter', 'goddess')
def put(n, wear, tunic, cloak=None, head='short hair', hair='Dark', skin='Mid', trim=None, hem=None, belt='leatherDark', sleeve=.5):
    wool = lambda c: c and (c if c[0].islower() else 'wool' + c) # or another key of src/render/palette.js that garments.js passes on
    W[n] = dict(wear=wear, tunic=wool(tunic), cloak=wool(cloak), head=head, hair='hair' + hair, skin='skin' + skin, trim=wool(trim), hem=hem or (.12 if wear != 'tunic' else .54), belt=belt, sleeve=sleeve)
# the middle
put('caesar', 'fallen', 'Yellow', 'legionRed', 'wreath', 'Grey', 'Light', 'Purple')
put('brutus', 'toga', 'White', 'Undyed', 'short hair', 'Dark', 'Light')
put('cassius', 'toga', 'White', 'White', 'full hair', 'Brown', 'Mid', 'Purple')
put('blond', 'mantle', 'White', 'Tan', 'short hair', 'Fair', 'Light', 'Purple')
put('grabber', 'tunic', 'Grey', None, 'beard', 'Dark', 'Mid')
put('lurker', 'toga', 'Grey', 'Rust', 'beard', 'Dark', 'Dark')
put('fist1', 'tunic', 'Brown', None, 'beard', 'Dark', 'Mid')
put('fist2', 'tunic', 'Undyed', None, 'short hair', 'Brown', 'Mid')
put('back1', 'tunic', 'White', None, 'short hair', 'Fair', 'Light', 'Purple')
put('back2', 'toga', 'White', 'White', 'bald', 'Grey', 'Light', 'Purple')
put('back3', 'tunic', 'Ochre', None, 'full hair', 'Red', 'Light')
# the left
put('casca', 'mantle', 'tunicBlue', 'Undyed', 'beard', 'Dark', 'Dark')
put('orange', 'toga', 'Teal', 'Rust', 'beard', 'Brown', 'Dark')
put('bald', 'toga', 'Sky', 'Red', 'bald with a beard', 'Grey', 'Mid')
put('youth', 'toga', 'Ochre', 'Brown', 'short hair', 'Dark', 'Mid')
put('pair1', 'mantle', 'Ochre', 'Brown', 'short hair', 'Brown', 'Mid')
put('pair2', 'toga', 'Grey', 'Grey', 'beard', 'Grey', 'Light')
put('dais1', 'toga', 'White', 'White', 'short hair', 'Grey', 'Light', 'Purple')
put('dais2', 'mantle', 'legionRed', 'Rose', 'full hair', 'Brown', 'Mid')
# the right
put('blue', 'toga', 'legionRed', 'tunicBlue', 'beard', 'Dark', 'Mid')
put('clasp', 'mantle', 'Teal', 'Red', 'beard', 'Brown', 'Mid')
put('reach', 'mantle', 'Yellow', 'Dark', 'full hair', 'Fair', 'Light')
put('greyback', 'toga', 'Sky', 'Undyed', 'beard', 'Grey', 'Light')
put('seated', 'toga', 'Yellow', 'White', 'short hair', 'Grey', 'Light', 'Purple')
put('stander', 'toga', 'White', 'White', 'full hair', 'Brown', 'Mid', 'Purple')
put('elder', 'toga', 'White', 'White', 'bald', 'Grey', 'Light', 'Purple')
put('hider', 'toga', 'Green', 'Green', 'short hair', 'Brown', 'Mid')
put('weeper', 'toga', 'Teal', 'Teal', 'beard', 'Dark', 'Mid')
put('mauve', 'toga', 'Purple', 'Purple', 'short hair', 'Dark', 'Mid')
put('bender', 'mantle', 'Ochre', 'Purple', 'short hair', 'Red', 'Mid')
put('whitehair', 'toga', 'Undyed', 'White', 'beard', 'Grey', 'Light', 'Purple')
put('clasped', 'toga', 'Teal', 'Rust', 'beard', 'Red', 'Mid')
put('bluefar', 'toga', 'Sky', 'Blue', 'short hair', 'Fair', 'Light')
# marble, all of one colour. The painter's Pompey is nude; this one has a cloak round the hips.
put('pompey', 'mantle', None, 'White', hem=.36)
put('minerva', 'toga', 'White', 'White', 'waved hair', belt=None)
put('jupiter', 'mantle', None, 'White', 'long hair and moustache')
put('goddess', 'toga', 'White', 'White', 'waved hair', belt=None)
