# Mythras Roll20 Sheet Documentation: Import
The import function is provided to allow the import of characters from the [Mythras Encounter Generator (MEG)](https://mythras.skoll.xyz/).  To use it please follow the instructions below:
1. Visit the [Mythras Encounter Generator (MEG)](https://mythras.skoll.xyz/).
2. Search for your desired enemy and click to visit its template page.
3. Note the number at the end of the URL in your browser's navigation bar.  For example, if you looked up a zombie and opened its page, you may find the URL is `https://mythras.skoll.xyz/enemy_template/3224/`.  The number we want is `3224`.
4. Go to this url but replace `####` with the number noted in step 3.  `http://skoll.xyz/mythras_eg/generate_enemies_json/?amount=1&id=####`.
    * By default this will generate 1 character but you can repalce `&amount=1` with the number you wish to generate to get more.  Eg, http://skoll.xyz/mythras_eg/generate_enemies_json/?amount=6&id=3224`
    * Some browsers, like Firefox, may render the JSON data in a more human friendly format.  We need the raw data version.  If your browser does this click the `Raw Data` tab to get the format we need.
5. Copy and paste the JSON data into `Import Data`
6. Click the `Import` button to load the character into the Roll20 sheet.
   * By default, the import will automatically determine if the character is a "Creature" sheet type or a "Spirit" sheet type and will configure the sheet as such.
   * If you generated multiple characters in the JSON export you can change the number to import.  Simply enter the number you want in the `#` input.
7. If you want to generate more JSON exports of the same type simply refresh the JSON data page to generate a new copy.

## Notice
* It is always recommended to import with a fresh character.  Importing on an existing character will overwrite data and may have unexpected results.

## Classic Fantasy magic
Channel (INT+CHA), Piety (CHA+POW), Arcane Casting (INT+POW) and Arcane Knowledge (INT+INT) in `skills` are imported as professional skills. A Piety skill that names the deity, such as `Piety (Loth)` or `Piety: Plague God`, counts as Piety and keeps its full name.

The import creates a tradition for each pair of skills:
* **Arcane Magic** from Arcane Casting and Arcane Knowledge.
* **Divine Magic** from Channel and Piety.

The MEG template editor has no fields for Classic Fantasy spells, so template authors record them in other ways. Spells written in the notes stay in the sheet notes, and you can add them to the tradition by hand. Spells listed under another type are moved when the skills make it clear they are Classic Fantasy spells:
* `sorcery_spells` become Arcane Magic spells if the character has Arcane Casting and Arcane Knowledge but not Invocation and Shaping.
* `folk_spells` become Divine Magic spells if the character has Channel and Piety but not Folk Magic.

The import also accepts two optional lists, which MEG does not produce but other tools can:
* `arcane_magic_spells`: spell names for the Arcane Magic tradition.
* `divine_magic_spells`: spell names for the Divine Magic tradition.

Both use the same plain-string format as `sorcery_spells` and `theism_spells`, for example `"arcane_magic_spells": ["Sleep", "Shield"]`. A spell list on its own also creates its tradition, linked to whichever of its skills the character has. A spell that appears in both an explicit list and a moved MEG list is imported once.

`cult_rank` is optional. When it is missing, traditions keep the sheet's default rank.
