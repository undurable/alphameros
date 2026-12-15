# Pronunciation

Alphameros uses the **Erasmian** pronunciation, the convention taught in most
schools and universities. The UI says so wherever sounds are described.
It is a teaching convention, not a claim about how Greek sounded at any one time.

Per-letter hints live in `content/alphabet/letters.yaml` (`sound`).
Notes on choices that differ between textbooks:

- φ θ χ are taught as f, th (thin), ch (loch), the common classroom practice,
  not as aspirated p, t, k.
- ζ is zd (wisdom).
- η is a long open e (air), ω a long open o (saw).
- υ is French u / German ü.
- Diphthongs: αι as in aisle, ει as in eight, οι as in oil, ου as in food,
  αυ as in how, ευ/ηυ as e + u.

## In IPA, for audio

`src/lib/greek/ipa.ts` turns Greek into IPA by rule (`toIpa`), to drive
speech synthesis at build time (roadmap step 7). It follows the notes above,
with the English school as the first convention (`erasmian-en`); the Italian
school (θ as t, χ as k) is to come as a second table, chosen by the
learner's language. Choices made there:

- The written accent, acute, grave or circumflex, is read as stress (ˈ
  before the syllable). Unaccented words (ὁ, ἐν, οὐ, enclitics) have none.
- Vowel length is shown only where the spelling shows it: η ɛː, ω ɔː, ου uː,
  a circumflex or an iota subscript (ᾳ aː, ῳ ɔː, the iota is silent).
  Unmarked α ι υ are read short.
- The rough breathing is h, also on a diphthong (υἱός hyiˈos); ρ is r.
- γ before γ κ ξ χ is ŋ (ἄγγελος ˈaŋɡelos).
- A syllable begins with the consonants that could begin a Greek word
  (στ, θρ, πτ…), otherwise with the last one (Μυρρίνη myrˈrinɛː).

Reconstructed Attic pronunciation, with pitch accent, may be offered later
as an option (open question in SPEC §9).
