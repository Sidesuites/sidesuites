#!/usr/bin/env python3
"""Build the published furniture catalog of the 3D walkthrough from the Furniture Planner's catalog.

    python3 tools/walk/strip_catalog.py <planner-catalog.js> <output.js>

The planner's catalog (shared/catalog.js in the Furniture Planner) holds two things for every piece
of furniture: its shape and size, and what the owner needs to buy it (product name, store, SKU,
price, former price, offer, product link, listed size, seller's notes). The walkthrough draws the
shapes and reads none of the buying details, and the website is public, so the published file,
walkthrough/catalog.js, is built here: the same source text with the buying details taken out.

What is written:
  - a new header comment that says where the file comes from and what was left out;
  - every other line of the planner's file as it stands, except that
      * the buying fields (REMOVE below) are cut out of every item, with a text constant that only
        those fields used (the shared delivery note of one maker);
      * every comment is dropped, because the planner's comments describe the products by maker,
        store and SKU. Lines left empty by this are dropped too, and no two blank lines follow
        each other;
      * the planner names some pieces, materials and labels after the product they were drawn from.
        Those names are replaced with plain descriptive ones (RENAME below), wherever the name is a
        whole identifier or a whole string: the piece's id, its entry in ORDER, a material's name
        and every place it is used, a label.
    No other token of the program changes: the script reads its own output back and checks that
    it holds exactly the tokens it meant to keep, in the same order, and that no word of the
    product names, makers, stores, product links, SKUs, finishes or notes is left in any name or
    string of the program unless it is a plain word (GENERIC below).

It fails (exit status 1, a message on stderr, nothing written) rather than write a file it is not
sure of, when the input is not what it expects. In particular:
  - an item has a field that is in neither REMOVE nor KEEP (decide which list it belongs in);
  - a field it is meant to remove does not look as expected (a price that is not a number, a link
    that is not a link, a note built from something other than text);
  - an item is defined in a way it does not know (anything but `ITEMS.x = { ... }` or
    `ITEMS.x = mix(shared, { ... })`), or a removed field is still read or named afterwards;
  - a store name, a SKU or a link is still in the output;
  - a name in RENAME is no longer in the input, or a new name is already used there;
  - a word of the buying fields that is not a plain word (GENERIC) is still part of a name or a
    string in the output (rename it in RENAME, or, if it is a plain word, add it to GENERIC);
  - the input has no buying fields at all (it is probably a published build already).

Python 3 standard library only; no network. The same input always gives the same bytes.
"""

import hashlib
import os
import re
import sys

# --------------------------------------------------------------------------------------------
# What goes and what stays. Every field of every item must be in exactly one of the two tables.

# field -> the shape its value must have
#   text    a string, or strings and text constants joined with +
#   number  one number
#   link    one string that starts with http:// or https://, or another item's link (ITEMS.x.url)
#   data    plain literals only (strings, numbers, true/false/null, in objects and arrays)
#   flag    true or false
REMOVE = {
    'name':   'text',    # the product's full name
    'short':  'text',    # maker, range or variant, as the planner's tray shows it
    'kind':   'text',    # the variant bought: size, finish, colour
    'store':  'text',    # the shop
    'sku':    'text',    # the shop's article number
    'price':  'number',  # the price
    'was':    'number',  # the former price
    'offer':  'data',    # a time-limited price and its conditions
    'url':    'link',    # the product page
    'listed': 'text',    # the size as the listing words it (w, d and h stay)
    'note':   'text',    # the seller's and the buyer's notes: delivery, stock, what is included
    'extra':  'flag',    # "not one of the links": only the planner's price list uses it
}

# field -> why the walkthrough (or the catalog's own code) needs it
KEEP = {
    'label':  'the plain name of the piece ("Futon sofa"); the fold button is named after it',
    'w':      'width, inches',
    'd':      'depth, inches',
    'h':      'height, inches',
    'fit':    'settle the built mesh to exactly w, d and h',
    'shape':  'footprint: rect or circle',
    'shadow': 'the contact shadow under the piece',
    'parts':  'the shape itself',
    'partOf': 'the piece it belongs with',
    'light':  'where a lamp shines from',
    'over':   'a part that hangs over other pieces',
    'reach':  'the line of an arm that reaches out',
    'solids': 'the blocks a visitor walks around',
    'tops':   'flat surfaces something can stand on',
    'sits':   'it stands on such a surface',
    'foot':   'the outline, for pieces that are not one rectangle',
    'flat':   'it lies on the floor and is walked over',
    'toggle': 'the other state of a folding or mirrored piece',
    'alias':  'the piece this state belongs to',
    'state':  'the name of this state',
    'flip':   'what the fold button says',
    'shift':  'how far the piece moves when it changes state',
    'knee':   'where a chair may be pushed under it',
    'chair':  'it is a chair',
    'slots':  'compartments other pieces can stand in',
}

# Names the planner gives after the product a piece was drawn from, and the plain names the published
# file uses instead. The planner's name (the text of an identifier, or what a string holds) is given by
# the first 12 hex digits of its SHA-256, so that this repository does not spell the products' names:
#     python3 -c "import hashlib,sys; print(hashlib.sha256(sys.argv[1].encode()).hexdigest()[:12])" <name>
# Every entry must match something in the planner's file, and no new name may be in use there already.
RENAME = {
    # pieces (ITEMS.<id>, ORDER, toggle/alias/partOf, the layouts' "type")
    '3198ffddd70e': 'bed_queen_walnut',
    'f965fa35faa2': 'storage_unit',
    'b24abc2ccc00': 'nightstand',
    'eccd481b0733': 'bookshelf_red',
    '7f5d0c045e72': 'wardrobe_red',
    'f902def4855c': 'sofa_three_seat',
    '9a160ff98d5e': 'lamp_arc',
    '992952a966f8': 'coffee_table_steel',
    '72554af938a3': 'side_table_round',
    '80aba71e489d': 'lounge_chair_table',
    '3295d7e61c61': 'table_lamp',
    '66ed0d423f77': 'room_divider',
    'ca700c8aa0b8': 'wall_bed',
    'e3684e263469': 'wall_bed_open',
    '1a14725e02bb': 'bookshelf_corner',
    '9fe934178537': 'armchair_chrome',
    '66f94174fa11': 'sofa_l',
    'd5d4b4b8051a': 'wardrobe_corner',
    '9e9ca5c7fee4': 'wardrobe_corner_m',
    'd458f7e3b895': 'sideboard_oak',
    'aed5bbfe9f59': 'wardrobe_mirror',
    'b993ca576bb3': 'cabinet_low',
    'e0d37a562806': 'wardrobe_corner_oak',
    # the planner's retired piece types (LEGACY) and a helper that builds one maker's cube shelving
    'edf7fb705603': 'shelf_old',
    'c689b2bb0d68': 'box_old',
    'e5d79d74b314': 'cubeShelf',
    # materials (MATS and every part that uses them)
    '04a7b8c898a6': 'bed_walnut',
    '2d6e5bd33bc2': 'storage_black',
    'f5401b56a5ff': 'storage_tan',
    '145a261ce2f0': 'lacquer_red',
    '92183ed242d9': 'lacquer_orange',
    'a97b1c5c19c7': 'walnut_dark',
    '495d5162ce02': 'divider_walnut',
    '091028663f03': 'wall_bed_walnut',
    '4fdf06d09f2c': 'shelf_orange',
    '92c600170b9c': 'oak_veneer',
    '869434a403f8': 'cabinet_white',
    'c942c7ec248d': 'cabinet_oak',
    '210a0fb1502e': 'wardrobe_white',
    '7282f4a53018': 'wardrobe_shade',
    '45ddebd79eb2': 'wardrobe_groove',
    'e691b9841ab5': 'lamp_yellow',
    '63069f3a638d': 'rosewood',
    # labels
    'ca014f7d2727': 'Corner wardrobe, oak door',
    'b3603f94a3f4': 'Wall bed',
}

# Plain words that the buying fields share with the catalog's own names and strings (materials, colours,
# kinds of furniture, words of the program). Every other word of the buying fields is taken for part of
# a product's, maker's or store's name and must not be left in a name or a string of the output.
GENERIC = set("""
    along and arc area arm back bamboo bark base bed bench black blue bookshelf breakfast brown cabinet
    cast chair cherry chrome coffee color corner cowhide depth desk dining divider door down each end
    face fixed flat flip floor fold folded folding for frames full futon glass grain green hole honey
    lamp leaf leather left legs long loop lounge loveseat low marble mattress mirror nook number oak off
    orange order ottoman out oxblood part plant planter poly put queen raw reach red right room rough
    round rug run rust seat set shade shaped shelf side sits sofa solid steel storage studio table tan
    the this three top tube unit use used veneer wall walnut wardrobe while white with wood yellow zinc
""".split())

HEADER = """/* Sidesuites furniture catalog, as published with the website's 3D walkthrough.
   Built from the Furniture Planner's catalog by tools/walk/strip_catalog.py. Do not edit this file
   by hand: change the planner's catalog and run the script again (see tools/walk/README.md).
   The sizes and the shapes are unchanged: every piece is built by the same code from the same numbers.
   Left out: the stores, prices, product links and sellers' notes, with the product names, SKUs,
   finishes and listed sizes that went with them, and the planner's comments, which describe the products.
   The pieces and their materials have plain descriptive names here, not the products' names.
   Units: inches. Item-local frame: origin at the footprint centre on the floor,
   +x = width, +y = back of the piece (bed head, chair back, the wall side of a cabinet), +z = up.
   The sizes are the sellers' own. The shapes are built here from those sizes and the product photos;
   they are not the makers' 3D files. */"""

# the helper that joins the shared part of an item with the rest: its meaning is relied on below
MIX = 'function mix ( a , b ) { var o = { } , k ; for ( k in a ) o [ k ] = a [ k ] ; for ( k in b ) o [ k ] = b [ k ] ; return o ; }'

WORD = re.compile(r'[A-Za-z][a-z0-9]+|[A-Z]{2,}[0-9]*(?![a-z])')     # the words of a buying field
PART = re.compile(r'[A-Z]?[a-z]+|[A-Z]+(?![a-z])|[0-9]+')            # the words of a name: snake_case, camelCase, text
MIN_SKU = 5      # shorter article numbers are not searched for in the output (they could match by chance)


class Refuse(Exception):
    """The input is not what this script expects."""


def refuse(msg, tok=None):
    raise Refuse(('line %d: ' % tok.line if tok is not None else '') + msg)


# --------------------------------------------------------------------------------------------
# A small JavaScript tokenizer: enough for the catalog, and loud about anything it does not know.

class Tok(object):
    __slots__ = ('kind', 'text', 'line', 'drop')

    def __init__(self, kind, text, line):
        self.kind = kind      # ws, nl, com, str, num, id, op
        self.text = text
        self.line = line
        self.drop = False


PUNCT = ['>>>=', '===', '!==', '>>>', '<<=', '>>=', '**=', '...', '&&', '||', '==', '!=', '<=', '>=', '+=', '-=',
         '*=', '/=', '%=', '&=', '|=', '^=', '++', '--', '<<', '>>', '=>', '**', '??', '?.',
         '{', '}', '(', ')', '[', ']', ';', ',', '<', '>', '+', '-', '*', '/', '%', '&', '|', '^', '!', '~', '?', ':', '=', '.']
ASSIGN = set(['=', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '<<=', '>>=', '>>>=', '**=', '++', '--'])
ID_START = set('abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ_$')
ID_PART = ID_START | set('0123456789')
NUMBER = re.compile(r'0[xX][0-9a-fA-F]+|(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?')
REGEX_AFTER_WORD = set(['return', 'typeof', 'instanceof', 'in', 'of', 'new', 'delete', 'void', 'throw', 'case', 'do', 'else', 'yield', 'await'])
DIVIDE_AFTER_OP = set([')', ']', '++', '--'])


def tokenize(src):
    toks, i, n, line, prev = [], 0, len(src), 1, None
    while i < n:
        c = src[i]
        if c == '\n':
            toks.append(Tok('nl', c, line)); line += 1; i += 1
            continue
        if c == ' ' or c == '\t':
            j = i
            while j < n and (src[j] == ' ' or src[j] == '\t'):
                j += 1
            toks.append(Tok('ws', src[i:j], line)); i = j
            continue
        if src.startswith('/*', i):
            j = src.find('*/', i + 2)
            if j < 0:
                raise Refuse('line %d: a comment is never closed' % line)
            t = Tok('com', src[i:j + 2], line); toks.append(t); line += t.text.count('\n'); i = j + 2
            continue
        if src.startswith('//', i):
            j = src.find('\n', i)
            j = n if j < 0 else j
            toks.append(Tok('com', src[i:j], line)); i = j
            continue
        if c == "'" or c == '"':
            j = i + 1
            while True:
                if j >= n or src[j] == '\n':
                    raise Refuse('line %d: a string is never closed' % line)
                if src[j] == '\\':
                    if j + 1 < n and src[j + 1] == '\n':
                        raise Refuse('line %d: a string runs over the end of the line' % line)
                    j += 2
                    continue
                if src[j] == c:
                    break
                j += 1
            j += 1
            t = Tok('str', src[i:j], line)
        elif c == '`':
            raise Refuse('line %d: template strings are not known to this script' % line)
        elif c.isdigit() or (c == '.' and i + 1 < n and src[i + 1].isdigit()):
            m = NUMBER.match(src, i)
            j = m.end()
            if j < n and src[j] in ID_PART:
                raise Refuse('line %d: a number this script cannot read: %r' % (line, src[i:j + 6]))
            t = Tok('num', src[i:j], line)
        elif c in ID_START:
            j = i + 1
            while j < n and src[j] in ID_PART:
                j += 1
            t = Tok('id', src[i:j], line)
        else:
            if c == '/':
                # division, or the start of a regular expression? Only division is known here.
                regex = (prev is None or (prev.kind == 'op' and prev.text not in DIVIDE_AFTER_OP)
                         or (prev.kind == 'id' and prev.text in REGEX_AFTER_WORD))
                if regex:
                    raise Refuse('line %d: a regular expression (or a "/" this script cannot place)' % line)
            for p in PUNCT:
                if src.startswith(p, i):
                    break
            else:
                raise Refuse('line %d: a character this script does not know: %r' % (line, c))
            t = Tok('op', p, line)
            j = i + len(p)
        toks.append(t); prev = t; i = j
    return toks


def unquote(tok):
    """The text of a string token, with the simple escapes resolved."""
    return re.sub(r'\\(.)', lambda m: {'n': '\n', 't': '\t'}.get(m.group(1), m.group(1)), tok.text[1:-1])


# --------------------------------------------------------------------------------------------
# Reading the catalog

class Catalog(object):
    def __init__(self, src):
        self.toks = tokenize(src)
        self.sig = [k for k, t in enumerate(self.toks) if t.kind not in ('ws', 'nl', 'com')]   # the program itself
        self.match = {}        # bracket -> its partner (indices into self.sig)
        self.braces = []       # for every significant token: the open braces around it
        self.removed = {}      # field -> how many item literals had it
        self.items = []        # names of the items, in order
        self.unknown = {}      # field in neither table -> first line
        self.text_values = {}  # field -> the strings found in the removed values
        self.constants = []    # text constants taken out with the fields that used them
        self.in_removed = set()  # significant tokens that sit inside a removed value
        self._brackets()

    def tok(self, s):
        return self.toks[self.sig[s]] if 0 <= s < len(self.sig) else Tok('op', '', 0)

    def text(self, s):
        return self.tok(s).text

    def _brackets(self):
        stack, pairs = [], {'(': ')', '[': ']', '{': '}'}
        for s in range(len(self.sig)):
            t = self.tok(s)
            self.braces.append(tuple(b for b in stack if self.text(b) == '{'))
            if t.kind != 'op':
                continue
            if t.text in pairs:
                stack.append(s)
            elif t.text in (')', ']', '}'):
                if not stack or pairs[self.text(stack[-1])] != t.text:
                    refuse('a "%s" that closes nothing' % t.text, t)
                o = stack.pop(); self.match[o] = s; self.match[s] = o
        if stack:
            refuse('a "%s" that is never closed' % self.text(stack[-1]), self.tok(stack[-1]))

    def words(self, a, b):
        return ' '.join(self.text(s) for s in range(a, b))

    # ---- object literals -------------------------------------------------------------------
    def entries(self, open_s):
        """The properties of the object literal that opens at open_s: [key, key_s, last_s, comma_s]."""
        close_s, out, s = self.match[open_s], [], open_s + 1
        while s < close_s:
            key = self.tok(s)
            if key.kind != 'id' or self.text(s + 1) != ':':
                refuse('a property this script cannot read (it knows only  name: value), at "%s"' % self.words(s, min(s + 4, close_s)), key)
            e = s + 2
            while e < close_s and self.text(e) != ',':
                e = self.match[e] + 1 if self.text(e) in ('(', '[', '{') else e + 1
            if e == s + 2:
                refuse('the property "%s" has no value' % key.text, key)
            out.append([key.text, s, e - 1, e if e < close_s else None])
            s = e + 1
        return out

    def strip_literal(self, open_s, where):
        """Mark the buying fields of one item literal for removal."""
        ents = self.entries(open_s)
        keep = []
        for n, (key, key_s, last_s, comma_s) in enumerate(ents):
            if key in REMOVE:
                self.check_value(key, key_s + 2, last_s, where)
                for s in range(key_s, last_s + 1):
                    self.in_removed.add(s)
                self.drop(key_s, last_s)
                if comma_s is not None:
                    self.tok(comma_s).drop = True
                self.removed[key] = self.removed.get(key, 0) + 1
            elif key in KEEP:
                keep.append(n)
            else:
                self.unknown.setdefault(key, (self.tok(key_s).line, where))
        if keep and keep[-1] != len(ents) - 1 and ents[keep[-1]][3] is not None:
            self.tok(ents[keep[-1]][3]).drop = True      # the comma after what is now the last property

    def drop(self, a, b):
        """Drop the significant tokens a..b and everything between them."""
        for k in range(self.sig[a], self.sig[b] + 1):
            if self.toks[k].kind != 'nl':
                self.toks[k].drop = True

    def check_value(self, key, a, b, where):
        shape, first = REMOVE[key], self.tok(a)
        kinds = [self.tok(s).kind for s in range(a, b + 1)]
        texts = [self.text(s) for s in range(a, b + 1)]

        def bad(expected):
            refuse('%s: the field "%s" should be %s, but it reads: %s' % (where, key, expected, self.words(a, min(b + 1, a + 12))), first)

        if shape == 'number':
            if kinds != ['num']:
                bad('one number')
        elif shape == 'flag':
            if texts not in (['true'], ['false']):
                bad('true or false')
        elif shape == 'link':
            if kinds == ['str']:
                if not re.match(r'https?://\S+$', unquote(first)):
                    bad('a link (http:// or https://)')
                self.text_values.setdefault(key, []).append(unquote(first))
            elif not (len(texts) == 5 and texts[0] == 'ITEMS' and texts[1] == '.' and kinds[2] == 'id' and texts[3] == '.' and texts[4] == key):
                bad('a link, or another item\'s link (ITEMS.x.%s)' % key)
        elif shape == 'text':
            for n, s in enumerate(range(a, b + 1)):
                t = self.tok(s)
                if n % 2 == 1:
                    if t.text != '+':
                        bad('text')
                elif t.kind == 'str':
                    self.text_values.setdefault(key, []).append(unquote(t))
                elif t.kind == 'id' and self.text(s - 1) != '.' and self.text(s + 1) not in ('.', '(', '['):
                    if t.text not in self.constants:
                        self.constants.append(t.text)
                else:
                    bad('text')
            if len(texts) % 2 == 0:
                bad('text')
        elif shape == 'data':
            if texts[0] not in ('{', '['):
                bad('an object or a list of plain values')
            for s in range(a, b + 1):
                t = self.tok(s)
                ok = (t.kind in ('str', 'num') or (t.kind == 'op' and t.text in ('{', '}', '[', ']', ',', ':', '-'))
                      or (t.kind == 'id' and (t.text in ('true', 'false', 'null') or self.text(s + 1) == ':')))
                if not ok:
                    bad('plain values only')
                if t.kind == 'str':
                    self.text_values.setdefault(key, []).append(unquote(t))

    # ---- the whole file ----------------------------------------------------------------------
    def read(self):
        toks, sig = self.toks, self.sig
        if not toks or toks[0].kind != 'com' or not toks[0].text.startswith('/*'):
            refuse('the file should open with its header comment')
        if self.words(0, 6) != '( function ( root ) {' or self.words(len(sig) - 2, len(sig)) != ') ;' or self.text(self.match.get(5, -1)) != '}':
            refuse('the file should be one function: (function (root) { ... })(...);')
        body = 5                                         # the brace of that function
        if self.match[0] != self.match[body] + 1 or self.match[len(sig) - 2] != self.match[0] + 1:
            refuse('the file should be one function: (function (root) { ... })(...);')
        joined = self.words(0, len(sig))
        if joined.count('var ITEMS = { } ;') != 1:
            refuse('expected exactly one "var ITEMS = {};" for the items to be added to')
        if 'root . SSCatalog = api ;' not in joined or 'ITEMS : ITEMS' not in joined:
            refuse('expected the catalog to be handed out as root.SSCatalog = api, with ITEMS in it')
        if joined.count(MIX) != 1:
            refuse('the helper mix(a, b) is missing or is no longer the plain "everything of a, then everything of b"')

        # the materials table: the one place where a field called "kind" is not an item's
        self.mats = None
        for s in range(len(sig)):
            if self.words(s, s + 4) == 'var MATS = {' and self.braces[s] == (body,):
                if self.mats is not None:
                    refuse('two tables called MATS', self.tok(s))
                self.mats = s + 3
        if self.mats is None:
            refuse('expected the materials table "var MATS = { ... }"')

        # every place the items table is written to
        shared = {}                                      # brace of a shared literal -> done
        for s in range(len(sig)):
            t = self.tok(s)
            if t.kind != 'id' or t.text != 'ITEMS' or self.text(s - 1) == '.':
                continue
            nxt = self.text(s + 1)
            if self.text(s - 1) == 'var' or nxt == ':' or self.text(s - 1) == ':':
                continue                                 # its declaration, and its place in the api
            if nxt in ASSIGN:
                refuse('the items table itself is assigned to', t)
            if nxt == '[':
                after = self.match[s + 1] + 1
                if self.text(after) in ASSIGN or (self.text(after) == '.' and self.text(after + 2) in ASSIGN):
                    refuse('an item is written to through ITEMS[...]: this script knows only ITEMS.name = ...', t)
                continue
            if nxt != '.':
                continue                                 # read as a whole (Object.keys(ITEMS) ...)
            name, after = self.text(s + 2), self.text(s + 3)
            if after == '=':
                where = 'ITEMS.' + name
                if self.braces[s][:1] != (body,):
                    refuse('%s is defined outside the catalog function' % where, t)
                if self.text(s + 4) == '{':
                    lit = s + 4
                    if self.text(self.match[lit] + 1) != ';':
                        refuse('%s = { ... } should end the statement' % where, t)
                elif self.words(s + 4, s + 6) == 'mix (' and self.tok(s + 6).kind == 'id' and self.words(s + 7, s + 9) == ', {' \
                        and self.match[s + 8] + 1 == self.match[s + 5] and self.text(self.match[s + 5] + 1) == ';':
                    lit = s + 8
                    var, decl = self.text(s + 6), None
                    for d in range(s - 1, 2, -1):         # the nearest "var <name> = {" in a scope around this one
                        if self.text(d) == '{' and self.text(d - 1) == '=' and self.text(d - 2) == var and self.text(d - 3) == 'var' \
                                and self.braces[d] == self.braces[s][:len(self.braces[d])]:
                            decl = d
                            break
                    if decl is None:
                        refuse('%s = mix(%s, ...): cannot find "var %s = { ... }"' % (where, var, var), t)
                    if self.text(self.match[decl] + 1) != ';':
                        refuse('"var %s = { ... }" should end the statement' % var, self.tok(decl))
                    if decl not in shared:
                        shared[decl] = True
                        self.strip_literal(decl, 'the shared part "%s" of %s' % (var, where))
                else:
                    refuse('%s is defined in a way this script does not know: %s' % (where, self.words(s, s + 9)), t)
                if name in self.items:
                    refuse('%s is defined twice' % where, t)
                self.items.append(name)
                self.strip_literal(lit, where)
            elif after in ASSIGN:
                refuse('ITEMS.%s is changed with "%s"' % (name, after), t)
            elif after == '.' and self.text(s + 5) in ASSIGN:
                field = self.text(s + 4)
                if self.text(s + 5) != '=' or field in REMOVE:
                    refuse('ITEMS.%s.%s is set outside the item\'s own definition: this script cannot take it out there' % (name, field), t)
                if field not in KEEP:
                    self.unknown.setdefault(field, (t.line, 'ITEMS.' + name))
        if self.unknown:
            raise Refuse('fields that are in neither REMOVE nor KEEP (add each to the table it belongs in): '
                         + '; '.join('"%s" (line %d, %s)' % (k, v[0], v[1]) for k, v in sorted(self.unknown.items())))
        if not self.items:
            refuse('no items found (ITEMS.name = { ... })')
        if not self.removed:
            refuse('no buying fields found in %d items: is this already a published build?' % len(self.items))

        # text constants used by removed fields only: they go too
        for name in self.constants:
            uses = [s for s in range(len(sig)) if self.tok(s).kind == 'id' and self.text(s) == name]
            decl = [s for s in uses if self.text(s - 1) == 'var' and self.text(s + 1) == '=' and self.tok(s + 2).kind == 'str'
                    and self.text(s + 3) == ';' and self.text(s - 2) in (';', '}', '{')]
            rest = [s for s in uses if s not in decl and s not in self.in_removed]
            if len(decl) != 1 or rest:
                refuse('"%s" is used in a removed field, but it is not a text constant that only removed fields use '
                       '(expected one "var %s = \'...\';" and no other use)' % (name, name), self.tok((rest or uses)[0]))
            self.text_values.setdefault('note', []).append(unquote(self.tok(decl[0] + 2)))
            self.drop(decl[0] - 1, decl[0] + 3)

        for t in toks[1:]:
            if t.kind == 'com':
                t.drop = True
        self.rename()

    def rename(self):
        """Give the pieces, materials and labels that carry a product's name their plain names (RENAME)."""
        def key(text):
            return hashlib.sha256(text.encode('utf-8')).hexdigest()[:12]
        new = set(RENAME.values())
        if len(new) != len(RENAME):
            refuse('two entries of RENAME give the same new name')
        used, self.renamed = {}, 0
        for t in self.toks:
            if t.kind not in ('id', 'str'):
                continue
            text = unquote(t) if t.kind == 'str' else t.text
            if text in new:
                refuse('the new name %r is already used in the input: choose another in RENAME' % text, t)
            k = key(text)
            if k not in RENAME:
                continue
            to = RENAME[k]
            if t.kind == 'str':
                if '\\' in t.text:
                    refuse('a string to rename holds an escape', t)
                t.text = t.text[0] + to + t.text[0]
            else:
                if not re.match(r'[A-Za-z_$][A-Za-z0-9_$]*$', to):
                    refuse('RENAME gives %r for an identifier' % to, t)
                t.text = to
            used[k] = used.get(k, 0) + 1
            if not t.drop:
                self.renamed += 1
        stale = sorted(k for k in RENAME if k not in used)
        if stale:
            refuse('entries of RENAME that match nothing in the input (the planner renamed them?): '
                   + ', '.join('%s -> %s' % (k, RENAME[k]) for k in stale))
        self.rename_used = used

    # ---- writing -------------------------------------------------------------------------------
    def render(self):
        toks, lines, cur = self.toks, [], []
        for t in toks[1:]:                               # the old header is replaced
            if t.kind == 'nl':
                lines.append(cur); cur = []
            else:
                cur.append(t)
        if cur:
            refuse('the file should end with a line break')
        if lines and lines[0]:
            refuse('the header comment should have its lines to itself', lines[0][0])
        out = [HEADER]
        for line in lines[1:]:
            if not any(t.drop for t in line):
                out.append(''.join(t.text for t in line))
                continue
            kept = [t for t in line if not t.drop and t.kind != 'ws']
            if not kept:
                continue                                 # nothing left of this line
            text, gap = (line[0].text if line[0].kind == 'ws' else ''), False
            for n, t in enumerate(line):
                if t.drop:
                    if t.kind == 'com' and '\n' in t.text and t is not line[-1] and kept[0] is not t and any(k is x for k in kept for x in line[:n]) and any(k is x for k in kept for x in line[n + 1:]):
                        refuse('a comment of several lines sits between two pieces of code', t)
                    gap = True
                    continue
                if t.kind == 'ws':
                    continue
                if t is not kept[0]:
                    before = line[n - 1]
                    text += before.text if before.kind == 'ws' else (' ' if gap else '')
                text += t.text
                gap = False
            out.append(text.rstrip(' \t'))
        final = []
        for text in out:
            if text == '' and final and final[-1] == '':
                continue                                 # no two blank lines in a row
            final.append(text)
        return '\n'.join(final) + '\n'

    def verify(self, out):
        """Read the output back: it must be the kept tokens, the new header, and nothing else."""
        again = tokenize(out)
        want = [t.text for t in self.toks if t.kind not in ('ws', 'nl', 'com') and not t.drop]
        got = [t.text for t in again if t.kind not in ('ws', 'nl', 'com')]
        if want != got:
            n = next((k for k in range(min(len(want), len(got))) if want[k] != got[k]), min(len(want), len(got)))
            raise Refuse('internal check failed: the output is not the kept program (first difference at token %d: %r)' % (n, got[n:n + 6]))
        comments = [t for t in again if t.kind == 'com']
        if len(comments) != 1 or comments[0].text != HEADER or again[0] is not comments[0]:
            raise Refuse('internal check failed: the output should hold the new header and no other comment')
        cat = Catalog(out)                               # the same structure checks, on what was written
        sig = cat.sig
        mats_brace = next((s + 3 for s in range(len(sig)) if cat.words(s, s + 4) == 'var MATS = {'), None)
        mats_entry = lambda s: len(cat.braces[s]) == 3 and cat.braces[s][1] == mats_brace
        for s in range(len(sig)):
            t = cat.tok(s)
            if t.kind == 'id' and t.text in REMOVE:
                if cat.text(s - 1) == '.':
                    raise Refuse('line %d of the output: the catalog\'s own code still reads the removed field ".%s"' % (t.line, t.text))
                if cat.text(s + 1) == ':' and cat.text(s - 1) in ('{', ',') and not (t.text == 'kind' and mats_entry(s)):
                    raise Refuse('line %d of the output: a field called "%s" is still there (an item defined in a way this script does not know?)' % (t.line, t.text))
            if t.kind == 'str' and unquote(t) in REMOVE:
                raise Refuse('line %d of the output: the removed field "%s" is still named, as a string' % (t.line, unquote(t)))
        low = out.lower()
        if 'http' in low:
            raise Refuse('the output still holds a link ("http")')
        for store in sorted(set(self.text_values.get('store', []))):
            if store and store in out:
                raise Refuse('the output still holds the store name %r' % store)
        for sku in sorted(set(self.text_values.get('sku', []))):
            if len(sku) >= MIN_SKU and sku in out:
                raise Refuse('the output still holds the SKU %r' % sku)
        for link in sorted(set(self.text_values.get('url', []))):
            if link in out:
                raise Refuse('the output still holds a product link')
        # every word of the buying fields that is not a plain word: none may be part of a name or a string
        names = set()
        for field in REMOVE:
            for v in self.text_values.get(field, []):
                if field == 'url':
                    v = re.sub(r'[?#].*$', '', v)
                names |= set(w.lower() for w in WORD.findall(v) if len(w) >= 3)
        names -= GENERIC
        left = {}
        for t in again:
            if t.kind in ('id', 'str'):
                for w in PART.findall(unquote(t) if t.kind == 'str' else t.text):
                    if w.lower() in names:
                        left.setdefault(w.lower(), t.line)
        if left:
            raise Refuse('words of the product names, makers or stores are still in the output (rename them in RENAME, '
                         'or add a plain word to GENERIC): ' + ', '.join('"%s" (line %d)' % (w, n) for w, n in sorted(left.items())))
        self.name_words = len(names)


def build(src):
    if '\r' in src:
        raise Refuse('the file has Windows line ends (CR); expected plain LF')
    if src.startswith('﻿'):
        raise Refuse('the file starts with a byte-order mark')
    cat = Catalog(src)
    cat.read()
    out = cat.render()
    cat.verify(out)
    return cat, out


def main(argv):
    if len(argv) != 3 or argv[1].startswith('-'):
        sys.stderr.write('usage: python3 strip_catalog.py <planner-catalog.js> <output.js>\n')
        return 2
    src_path, out_path = argv[1], argv[2]
    try:
        if os.path.exists(out_path) and os.path.samefile(src_path, out_path):
            raise Refuse('the output would overwrite the input')
        with open(src_path, 'rb') as f:
            raw = f.read()
        try:
            src = raw.decode('utf-8')
        except UnicodeDecodeError as e:
            raise Refuse('the input is not UTF-8 text (%s)' % e)
        cat, out = build(src)
    except Refuse as e:
        sys.stderr.write('strip_catalog.py: REFUSED, nothing written: %s\n' % e)
        return 1
    except (IOError, OSError) as e:
        sys.stderr.write('strip_catalog.py: %s\n' % e)
        return 1
    data = out.encode('utf-8')
    tmp = out_path + '.tmp'
    with open(tmp, 'wb') as f:
        f.write(data)
    os.replace(tmp, out_path)

    stores = sorted(set(cat.text_values.get('store', [])))
    print('strip_catalog.py: %s -> %s' % (src_path, out_path))
    print('  items: %d' % len(cat.items))
    print('  fields removed (number of item definitions that had each): '
          + ', '.join('%s %d' % (k, cat.removed[k]) for k in REMOVE if k in cat.removed))
    print('  text constants removed with them: %s' % (', '.join(cat.constants) or 'none'))
    print('  comments removed: %d (the header is rewritten)' % (sum(1 for t in cat.toks if t.kind == 'com') - 1))
    print('  checked absent from the output: "http", %d product links, %d store names, %d SKUs of %d or more characters'
          % (len(set(cat.text_values.get('url', []))), len(stores), len([s for s in set(cat.text_values.get('sku', [])) if len(s) >= MIN_SKU]), MIN_SKU))
    print('  renamed: %d names (RENAME), %d places in the output' % (len(cat.rename_used), cat.renamed))
    print('  checked absent from every name and string: %d words of the buying fields that are not plain words' % cat.name_words)
    print('  size: %d -> %d bytes' % (len(raw), len(data)))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
