<?php

declare(strict_types=1);

/*
 * AccessPlus
 *
 * Package: vtinnovations/accessplus
 * Copyright: V&T Innovations Team
 * Licence: LGPL-3.0-or-later
 * Website: https://www.v-t.one
 */

namespace VTInnovations\AccessPlus\Frontend;

/**
 * Short, actionable explanations for the common axe-core rule ids. axe ships
 * English-only messages; this maps the rule id to a concise title + hint so the
 * report reads in the current language. English is the authoritative set; German
 * is a translation of it. Unknown rules fall back to axe's own text (the caller
 * gets null and keeps the finding's original message/suggestion).
 *
 * The language is taken from the current request (the backend user's language in
 * the backend, the page language in the frontend) via $GLOBALS['TL_LANGUAGE'],
 * with English as the fallback — matching the rest of the bundle, where English
 * is loaded first and other languages overlay it.
 */
final class AxeMessages
{
    /** @var array<string, array{title: string, hint: string}> */
    private const EN = [
        'color-contrast' => [
            'title' => 'Insufficient colour contrast',
            'hint' => 'Text and background contrast too weakly. Minimum contrast: 4.5:1 for normal text, 3:1 for large text (from 18pt, or 14pt bold). Adjust the text or background colour.',
        ],
        'image-alt' => [
            'title' => 'Image without alternative text',
            'hint' => 'The <img> is missing an alt attribute. Add meaningful alt text; purely decorative images get an empty alt="".',
        ],
        'input-image-alt' => [
            'title' => 'Image button without alternative text',
            'hint' => 'An <input type="image"> is missing alt text. Add an alt attribute describing the button\'s function.',
        ],
        'area-alt' => [
            'title' => 'Image-map area without alternative text',
            'hint' => 'An <area> in an image map is missing alt text. Add an alt attribute.',
        ],
        'role-img-alt' => [
            'title' => 'Element with role="img" without a label',
            'hint' => 'An element with role="img" needs a text alternative (aria-label or aria-labelledby).',
        ],
        'svg-img-alt' => [
            'title' => 'SVG graphic without a label',
            'hint' => 'Give an informative SVG (role="img") a text alternative (<title> or aria-label).',
        ],
        'link-name' => [
            'title' => 'Link without a discernible name',
            'hint' => 'The link has no readable text. Add visible link text or an aria-label that describes the target (not "click here").',
        ],
        'button-name' => [
            'title' => 'Button without a name',
            'hint' => 'The button is missing an accessible name. Add visible text or an aria-label.',
        ],
        'label' => [
            'title' => 'Form field without a label',
            'hint' => 'The input needs an associated <label> (for/id) or an aria-label so it is clear what to enter.',
        ],
        'form-field-multiple-labels' => [
            'title' => 'Form field with multiple labels',
            'hint' => 'A field is labelled more than once. Reduce it to exactly one clear label.',
        ],
        'select-name' => [
            'title' => 'Select field without a label',
            'hint' => 'The <select> is missing a label. Associate a <label> or set an aria-label.',
        ],
        'html-has-lang' => [
            'title' => 'Page language missing',
            'hint' => 'The <html> element is missing the lang attribute. Set the page language, e.g. lang="en".',
        ],
        'html-lang-valid' => [
            'title' => 'Invalid page language',
            'hint' => 'The lang attribute does not contain a valid language code. Use a valid code, e.g. "en".',
        ],
        'valid-lang' => [
            'title' => 'Invalid language value',
            'hint' => 'A lang attribute in the content is invalid. Use a valid language code.',
        ],
        'document-title' => [
            'title' => 'Page title missing',
            'hint' => 'The page is missing a <title>. Add a meaningful title in the <head>.',
        ],
        'duplicate-id' => [
            'title' => 'Duplicate ID',
            'hint' => 'An id occurs more than once. IDs must be unique – rename the duplicates.',
        ],
        'duplicate-id-aria' => [
            'title' => 'Duplicate ID in an ARIA reference',
            'hint' => 'An id referenced via ARIA is not unique. Make the IDs unique.',
        ],
        'frame-title' => [
            'title' => 'iframe without a title',
            'hint' => 'The <iframe> is missing a title attribute describing its content. Add one.',
        ],
        'th-has-data-cells' => [
            'title' => 'Table header without data cells',
            'hint' => 'Check the table structure: header cells (<th>) must belong to data cells.',
        ],
        'td-headers-attr' => [
            'title' => 'Incorrect headers assignment in table',
            'hint' => 'The headers attribute points to cells that do not exist. Correct the assignment.',
        ],
        'list' => [
            'title' => 'Invalid list structure',
            'hint' => '<ul>/<ol> may directly contain only <li> (or permitted elements). Clean up the structure.',
        ],
        'listitem' => [
            'title' => 'List item outside a list',
            'hint' => '<li> must be inside a <ul> or <ol>. Correct the nesting.',
        ],
        'definition-list' => [
            'title' => 'Invalid definition list',
            'hint' => 'Build the <dl> correctly with <dt>/<dd>.',
        ],
        'aria-required-attr' => [
            'title' => 'Required ARIA attribute missing',
            'hint' => 'The ARIA role requires certain attributes that are missing. Add the required aria-*.',
        ],
        'aria-required-children' => [
            'title' => 'Required ARIA child elements missing',
            'hint' => 'The ARIA role expects certain child roles. Build the structure accordingly.',
        ],
        'aria-required-parent' => [
            'title' => 'Required ARIA parent element missing',
            'hint' => 'The element with this ARIA role needs a suitable parent element.',
        ],
        'aria-valid-attr-value' => [
            'title' => 'Invalid ARIA attribute value',
            'hint' => 'An aria-* attribute has an invalid value. Correct it.',
        ],
        'aria-allowed-attr' => [
            'title' => 'Disallowed ARIA attribute',
            'hint' => 'An aria-* attribute is not allowed for this role. Remove it or change the role.',
        ],
        'aria-hidden-focus' => [
            'title' => 'Focusable element is aria-hidden',
            'hint' => 'An element hidden with aria-hidden="true" is still focusable. Remove it from the tab order.',
        ],
        'nested-interactive' => [
            'title' => 'Nested interactive elements',
            'hint' => 'Interactive elements (e.g. a button inside a link) must not be nested. Untangle the structure.',
        ],
        'meta-viewport' => [
            'title' => 'Zoom disabled',
            'hint' => 'The viewport setting prevents zooming (user-scalable=no/maximum-scale). Allow zooming.',
        ],
        'scrollable-region-focusable' => [
            'title' => 'Scrollable region not keyboard accessible',
            'hint' => 'A scrollable region is not focusable. Add tabindex="0" so it can be scrolled by keyboard.',
        ],
        'heading-order' => [
            'title' => 'Heading order skips levels',
            'hint' => 'Do not skip heading levels (h1–h6). Keep a logical order.',
        ],
        'empty-heading' => [
            'title' => 'Empty heading',
            'hint' => 'A heading contains no text. Add text or remove the heading.',
        ],
        'list-item' => [
            'title' => 'List item outside a list',
            'hint' => '<li> must be inside <ul>/<ol>.',
        ],
    ];

    /** @var array<string, array{title: string, hint: string}> */
    private const DE = [
        'color-contrast' => [
            'title' => 'Zu geringer Farbkontrast',
            'hint' => 'Text und Hintergrund kontrastieren zu schwach. Mindestkontrast: 4,5:1 für normalen Text, 3:1 für großen Text (ab 18pt bzw. 14pt fett). Text- oder Hintergrundfarbe anpassen.',
        ],
        'image-alt' => [
            'title' => 'Bild ohne Alternativtext',
            'hint' => 'Dem <img> fehlt ein alt-Attribut. Aussagekräftigen Alt-Text ergänzen; rein dekorative Bilder bekommen ein leeres alt="".',
        ],
        'input-image-alt' => [
            'title' => 'Bild-Schaltfläche ohne Alternativtext',
            'hint' => 'Einem <input type="image"> fehlt der Alt-Text. alt-Attribut mit der Funktion der Schaltfläche ergänzen.',
        ],
        'area-alt' => [
            'title' => 'Image-Map-Bereich ohne Alternativtext',
            'hint' => 'Einem <area> in einer Image-Map fehlt der Alt-Text. alt-Attribut ergänzen.',
        ],
        'role-img-alt' => [
            'title' => 'Element mit role="img" ohne Beschriftung',
            'hint' => 'Element mit role="img" braucht eine Textalternative (aria-label oder aria-labelledby).',
        ],
        'svg-img-alt' => [
            'title' => 'SVG-Grafik ohne Beschriftung',
            'hint' => 'Informativem SVG (role="img") eine Textalternative geben (<title> oder aria-label).',
        ],
        'link-name' => [
            'title' => 'Link ohne erkennbaren Namen',
            'hint' => 'Der Link hat keinen lesbaren Text. Sichtbaren Linktext oder aria-label ergänzen, der das Ziel beschreibt (nicht „hier klicken").',
        ],
        'button-name' => [
            'title' => 'Schaltfläche ohne Namen',
            'hint' => 'Dem Button fehlt ein zugänglicher Name. Sichtbaren Text oder aria-label ergänzen.',
        ],
        'label' => [
            'title' => 'Formularfeld ohne Beschriftung',
            'hint' => 'Eingabefeld braucht ein verknüpftes <label> (for/id) oder aria-label, damit klar ist, was einzugeben ist.',
        ],
        'form-field-multiple-labels' => [
            'title' => 'Formularfeld mit mehreren Labels',
            'hint' => 'Ein Feld ist mehrfach beschriftet. Auf genau ein eindeutiges Label reduzieren.',
        ],
        'select-name' => [
            'title' => 'Auswahlfeld ohne Beschriftung',
            'hint' => 'Dem <select> fehlt ein Label. <label> verknüpfen oder aria-label setzen.',
        ],
        'html-has-lang' => [
            'title' => 'Seitensprache fehlt',
            'hint' => 'Dem <html>-Element fehlt das lang-Attribut. Sprache der Seite setzen, z. B. lang="de".',
        ],
        'html-lang-valid' => [
            'title' => 'Ungültige Seitensprache',
            'hint' => 'Das lang-Attribut enthält keinen gültigen Sprachcode. Gültigen Code verwenden, z. B. „de".',
        ],
        'valid-lang' => [
            'title' => 'Ungültige Sprachangabe',
            'hint' => 'Ein lang-Attribut im Inhalt ist ungültig. Gültigen Sprachcode verwenden.',
        ],
        'document-title' => [
            'title' => 'Seitentitel fehlt',
            'hint' => 'Der Seite fehlt ein <title>. Aussagekräftigen Titel im <head> ergänzen.',
        ],
        'duplicate-id' => [
            'title' => 'Doppelte ID',
            'hint' => 'Eine id kommt mehrfach vor. IDs müssen eindeutig sein – doppelte umbenennen.',
        ],
        'duplicate-id-aria' => [
            'title' => 'Doppelte ID in ARIA-Referenz',
            'hint' => 'Eine per ARIA referenzierte id ist nicht eindeutig. IDs eindeutig machen.',
        ],
        'frame-title' => [
            'title' => 'iframe ohne Titel',
            'hint' => 'Dem <iframe> fehlt ein title-Attribut, das den Inhalt beschreibt. Ergänzen.',
        ],
        'th-has-data-cells' => [
            'title' => 'Tabellenkopf ohne Datenzellen',
            'hint' => 'Tabellenstruktur prüfen: Kopfzellen (<th>) müssen zu Datenzellen gehören.',
        ],
        'td-headers-attr' => [
            'title' => 'Falsche headers-Zuordnung in Tabelle',
            'hint' => 'Das headers-Attribut verweist auf nicht vorhandene Zellen. Zuordnung korrigieren.',
        ],
        'list' => [
            'title' => 'Fehlerhafte Listenstruktur',
            'hint' => '<ul>/<ol> dürfen direkt nur <li> (bzw. erlaubte Elemente) enthalten. Struktur bereinigen.',
        ],
        'listitem' => [
            'title' => 'Listeneintrag außerhalb einer Liste',
            'hint' => '<li> muss in einem <ul> oder <ol> stehen. Verschachtelung korrigieren.',
        ],
        'definition-list' => [
            'title' => 'Fehlerhafte Definitionsliste',
            'hint' => '<dl> korrekt mit <dt>/<dd> aufbauen.',
        ],
        'aria-required-attr' => [
            'title' => 'Pflicht-ARIA-Attribut fehlt',
            'hint' => 'Die ARIA-Rolle verlangt bestimmte Attribute, die fehlen. Erforderliche aria-* ergänzen.',
        ],
        'aria-required-children' => [
            'title' => 'Erforderliche ARIA-Kindelemente fehlen',
            'hint' => 'Die ARIA-Rolle erwartet bestimmte Kindrollen. Struktur entsprechend aufbauen.',
        ],
        'aria-required-parent' => [
            'title' => 'Erforderliches ARIA-Elternelement fehlt',
            'hint' => 'Das Element mit dieser ARIA-Rolle braucht ein passendes Elternelement.',
        ],
        'aria-valid-attr-value' => [
            'title' => 'Ungültiger ARIA-Attributwert',
            'hint' => 'Ein aria-*-Attribut hat einen ungültigen Wert. Korrigieren.',
        ],
        'aria-allowed-attr' => [
            'title' => 'Unzulässiges ARIA-Attribut',
            'hint' => 'Ein aria-*-Attribut ist für diese Rolle nicht erlaubt. Entfernen oder Rolle anpassen.',
        ],
        'aria-hidden-focus' => [
            'title' => 'Fokussierbares Element ist aria-hidden',
            'hint' => 'Ein per aria-hidden="true" verstecktes Element ist trotzdem fokussierbar. Aus dem Tab-Fluss nehmen.',
        ],
        'nested-interactive' => [
            'title' => 'Verschachtelte interaktive Elemente',
            'hint' => 'Interaktive Elemente (z. B. Button im Link) dürfen nicht ineinander liegen. Struktur entzerren.',
        ],
        'meta-viewport' => [
            'title' => 'Zoom unterbunden',
            'hint' => 'Die Viewport-Angabe verbietet das Zoomen (user-scalable=no/maximum-scale). Zoom zulassen.',
        ],
        'scrollable-region-focusable' => [
            'title' => 'Scrollbereich nicht per Tastatur erreichbar',
            'hint' => 'Ein scrollbarer Bereich ist nicht fokussierbar. tabindex="0" ergänzen, damit er per Tastatur scrollbar ist.',
        ],
        'heading-order' => [
            'title' => 'Überschriften-Reihenfolge springt',
            'hint' => 'Überschriftenebenen (h1–h6) nicht überspringen. Logische Reihenfolge einhalten.',
        ],
        'empty-heading' => [
            'title' => 'Leere Überschrift',
            'hint' => 'Eine Überschrift enthält keinen Text. Text ergänzen oder Überschrift entfernen.',
        ],
        'list-item' => [
            'title' => 'Listeneintrag außerhalb einer Liste',
            'hint' => '<li> muss in <ul>/<ol> stehen.',
        ],
    ];

    /**
     * Localised explanation for a known axe rule id, in the current request
     * language with English as the fallback. Returns null for unknown rules so
     * the caller keeps axe's own (English) message/suggestion.
     *
     * @return array{title: string, hint: string}|null
     */
    public static function localized(string $ruleId): ?array
    {
        if (self::isGerman()) {
            return self::DE[$ruleId] ?? self::EN[$ruleId] ?? null;
        }

        return self::EN[$ruleId] ?? null;
    }

    /**
     * Backwards-compatible accessor for the German explanation set.
     *
     * @return array{title: string, hint: string}|null
     */
    public static function german(string $ruleId): ?array
    {
        return self::DE[$ruleId] ?? null;
    }

    private static function isGerman(): bool
    {
        $lang = (string) ($GLOBALS['TL_LANGUAGE'] ?? '');

        return stripos($lang, 'de') === 0;
    }
}
