import { findAllFieldInstancesByName, findFieldByName, findFieldInstanceByName } from '@services/util-h5p.js';

export default class MemoryGame {

  /**
   * @class
   * @param {object} parent Parent element in semantics.
   * @param {object} field Semantics field properties.
   * @param {object} params Parameters entered in editor form.
   * @param {function} setValue Callback to set parameters.
   */
  constructor(parent, field, params, setValue) {
    this.parent = parent;
    this.field = field;
    this.params = params;
    this.setValue = setValue;

    // Callbacks to call when parameters change
    this.changes = [];

    // Let parent handle ready callbacks of children
    this.passReadies = true;

    // DOM
    this.$container = H5P.jQuery('<div>', {
      class: 'h5peditor-memory-game',
    });

    // Instantiate original field
    this.fieldInstance = new H5PEditor.widgets[this.field.type](this.parent, this.field, this.params, this.setValue);
    this.fieldInstance.appendTo(this.$container);

    // Relay changes
    if (this.fieldInstance.changes) {
      this.fieldInstance.changes.push(() => {
        this.handleFieldChange();
      });
    }

    this.mediaTypeSelectOptionsTemplate = this.extractMediaOptionsTemplate();
    this.addInitialEventListeners();
    this.updateMediaOptions();

    this.$errors = this.$container.find('.h5p-errors');
  }

  /**
   * Add initial event listeners to H5P editor fields where needed.
   */
  addInitialEventListeners() {
    const initialCardsList = findFieldInstanceByName('cards', this.fieldInstance);

    const initialCardMediaLists = [
      ...findAllFieldInstancesByName('card1Media', initialCardsList),
      ...findAllFieldInstancesByName('card2Media', initialCardsList),
    ];
    this.addListenersToCardMediaLists(initialCardMediaLists);

    // New card pair was added, and all new select fields need listener
    initialCardsList.on('addedItem', (event) => {
      const cardMediaLists = [
        ...findAllFieldInstancesByName('card1Media', event.data),
        ...findAllFieldInstancesByName('card2Media', event.data),
      ]
      this.addListenersToCardMediaLists(cardMediaLists);
    });
  }

  /**
   * Add listeners to card media lists in order to prepare new select fields and to trigger media type update.
   * @param {H5PEditor.List|H5PEditor.List[]} cardMediaLists Card media list or multiple lists.
   */
  addListenersToCardMediaLists(cardMediaLists = []) {
    if (!Array.isArray(cardMediaLists)) {
      cardMediaLists = [cardMediaLists];
    }

    cardMediaLists.forEach((cardMediaList) => {
      if (!(cardMediaList instanceof H5PEditor.List)) {
        console.warn('Argument is not an instance of H5PEditor.List');
        return;
      }

      const selectFields = findAllFieldInstancesByName('mediaType', cardMediaList);
      this.addListenerToMediaTypeSelectFields(selectFields, cardMediaList);

      // Media item added to card was not covered by initial listener adding procedure
      cardMediaList.on('addedItem', (event) => {
        const selectField = findFieldInstanceByName('mediaType', event.data);
        if (!selectField) {
          return;
        }

        this.addListenerToMediaTypeSelectFields(selectField, cardMediaList);

        this.updateMediaOptions(cardMediaList);
      })

      // Required to restore original options of 1st media item when 2nd media item is removed
      cardMediaList.on('removedItem', (event) => {
        this.updateMediaOptions(cardMediaList);
      })
    });
  }

  /**
   * Add change listener to select field(s) in order to trigger media type update.
   * @param {H5PEditor.Select|H5PEditor.Select[]} selectFields Select field or multiple select fields.
   * @param {H5PEditor.List} cardMediaList Media list that owns the select field(s), so only it gets updated.
   */
  addListenerToMediaTypeSelectFields(selectFields = [], cardMediaList) {
    if (!Array.isArray(selectFields)) {
      selectFields = [selectFields];
    }

    selectFields.forEach((field) => {
      if (!(field instanceof H5PEditor.Select)) {
        console.warn('Argument is not an instance of H5PEditor.Select');
        return;
      }

      field.changes.push(() => {
        this.updateMediaOptions(cardMediaList);
      });
    })
  }

  /**
   * Extract the options for media type select fields from semantics fields.
   * @returns {object[]} Options for media type select fields.
   */
  extractMediaOptionsTemplate() {
    const mediaTypeSelectField = findFieldByName('mediaType', this.field);
    if (!mediaTypeSelectField || !Array.isArray(mediaTypeSelectField.options)) {
      throw new Error('Could not find valid options for media select field!');
    }

    return mediaTypeSelectField.options;
  }

  /**
   * Update media type options for all media select field instances or specific card media list(s).
   * @param {H5PEditor.List|H5PEditor.List[]} [cardMediaLists] Specific card media list(s) to update.
   */
  updateMediaOptions(cardMediaLists) {
    if (!cardMediaLists) {
      cardMediaLists = [
        ...findAllFieldInstancesByName('card1Media', this.fieldInstance),
        ...findAllFieldInstancesByName('card2Media', this.fieldInstance),
      ];
    }

    if (!Array.isArray(cardMediaLists)) {
      cardMediaLists = [cardMediaLists];
    }

    this.updateMediaOptionsOfCardMediaList(cardMediaLists);
  }

  /**
   * Update media type options for specific media lists.
   * @param {H5PEditor.List[]}
   */
  updateMediaOptionsOfCardMediaList(cardMediaLists = []) {
    cardMediaLists.forEach((cardMediaList) => {
      if (!(cardMediaList instanceof H5PEditor.List)) {
        console.warn('Argument is not an instance of H5PEditor.List');
        return;
      }

      const listValue = cardMediaList.getValue();

      if (!Array.isArray(listValue) || listValue.length === 0) {
        return; // Does not have media on card
      }

      const mediaTypeSelectFields = findAllFieldInstancesByName('mediaType', cardMediaList);
      const select1 = mediaTypeSelectFields[0];

      if (listValue.length === 1) {
        this.updateMediaTypeSelectFieldOptions(select1);
      }
      else {
        const select2 = mediaTypeSelectFields[1];

        this.updateMediaTypeSelectFieldOptions(select2, select1.value);
        this.updateMediaTypeSelectFieldOptions(select1, select2.value);
      }
    });
  }

  /**
   * Update options of a media type select field.
   * @param {H5PEditor.Select} selectField Select field to update.
   * @param {string} [optionValueToExclude] Option value to exclude.
   */
  updateMediaTypeSelectFieldOptions(selectField, optionValueToExclude = '') {
    if (!(selectField instanceof H5PEditor.Select)) {
      console.warn('selectField argument is no instance of H5PEditor.Select');
      return;
    }

    const newOptions = this.buildMediaSelectFieldOptions(selectField.value, optionValueToExclude);

    selectField.$select.get(0).innerHTML = '';
    newOptions.forEach((option) => {
      selectField.$select.get(0).append(option);
    });

    if (selectField.value === optionValueToExclude) {
      // Can happen, because the first option is selected when a select field is created, before we could update it.
      const selectDOM = selectField.$select.get(0);
      selectDOM.selectedIndex = 0;
      selectDOM.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }

  /**
   * Build options for media type select field.
   * @param {string} selectedValue Selected option value.
   * @param {string} [optionValueToExclude] Option value to exclude.
   * @returns
   */
  buildMediaSelectFieldOptions(selectedValue, optionValueToExclude = '') {
    return this.mediaTypeSelectOptionsTemplate
      .filter((entry) => entry.value !== optionValueToExclude)
      .map((entry) => {
        const option = document.createElement('option');
        option.setAttribute('value', entry.value);
        if (entry.value === selectedValue) {
          option.setAttribute('selected', 'selected');
        }
        option.innerText = entry.label;

        return option;
      });
  }

  /**
   * Append field to wrapper. Invoked by H5P core.
   * @param {H5P.jQuery} $wrapper Wrapper.
   */
  appendTo($wrapper) {
    $wrapper.get(0).append(this.$container.get(0));
  }

  /**
   * Validate current values. Invoked by H5P core.
   * @returns {boolean} True, if current value is valid, else false.
   */
  validate() {
    return this.fieldInstance.validate();
  }

  /**
   * Remove self. Invoked by H5P core.
   */
  remove() {
    this.$container.get(0).remove();
  }

  /**
   * Handle change of field.
   */
  handleFieldChange() {
    this.params = this.fieldInstance.params;
    this.changes.forEach((change) => {
      change(this.params);
    });
  }
}
