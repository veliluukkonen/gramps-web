/*
Place picker that also allows creating a new place without leaving the form.

The inner list keeps the ID scheme of grampsjs-form-select-object-list, so
the parent form receives formdata:changed from the element "<id>-list".
*/

import {html, css, LitElement} from 'lit'
import {mdiPlus} from '@mdi/js'

import '@material/web/button/filled-button.js'
import '@material/web/button/outlined-button.js'
import '@material/web/button/text-button.js'
import '@material/web/textfield/filled-text-field.js'

import {sharedStyles} from '../SharedStyles.js'
import {GrampsjsAppStateMixin} from '../mixins/GrampsjsAppStateMixin.js'
import './GrampsjsFormSelectObjectList.js'
import './GrampsjsFormSelectType.js'
import './GrampsjsIcon.js'

class GrampsjsFormSelectPlace extends GrampsjsAppStateMixin(LitElement) {
  static get styles() {
    return [
      sharedStyles,
      css`
        .new-place {
          border: 1px solid var(--grampsjs-body-font-color-25, #ccc);
          border-radius: 8px;
          padding: 8px 16px;
          margin-bottom: 16px;
        }

        .new-place md-filled-text-field {
          width: 100%;
        }

        .error {
          color: var(--mdc-theme-error, #b00020);
        }

        p.right {
          text-align: right;
        }
      `,
    ]
  }

  static get properties() {
    return {
      objectsInitial: {type: Array},
      label: {type: String},
      fixedMenuPosition: {type: Boolean},
      _open: {type: Boolean},
      _busy: {type: Boolean},
      _error: {type: String},
      _types: {type: Object},
      _typesLocale: {type: Object},
      _loadingTypes: {type: Boolean},
    }
  }

  constructor() {
    super()
    this.objectsInitial = []
    this.label = ''
    this.fixedMenuPosition = false
    this._open = false
    this._busy = false
    this._error = ''
    this._types = {}
    this._typesLocale = {}
    this._loadingTypes = false
    this._placeType = ''
    this._enclosedBy = []
  }

  render() {
    return html`
      ${this._renderNewPlace()}
      <grampsjs-form-select-object-list
        ?fixedMenuPosition="${this.fixedMenuPosition}"
        id="${this.id}"
        class="picker"
        objectType="place"
        label="${this.label}"
        .objectsInitial="${this.objectsInitial}"
        .appState="${this.appState}"
      ></grampsjs-form-select-object-list>
    `
  }

  _renderNewPlace() {
    if (!this.appState.permissions?.canAdd) {
      return ''
    }
    if (!this._open) {
      return html`
        <p>
          <md-outlined-button type="button" @click="${this._handleOpen}">
            <grampsjs-icon slot="icon" path="${mdiPlus}"></grampsjs-icon>
            ${this._('Create a new place')}
          </md-outlined-button>
        </p>
      `
    }
    return html`
      <div class="new-place" @formdata:changed="${this._handleFormData}">
        <h4 class="label">${this._('New Place')}</h4>
        <md-filled-text-field
          id="new-place-name"
          label="${this._('Name')}"
          required
          @keydown="${this._handleKey}"
        ></md-filled-text-field>

        <grampsjs-form-select-type
          id="new-place-type"
          .appState="${this.appState}"
          ?loadingTypes="${this._loadingTypes}"
          defaultValue="Unknown"
          typeName="place_types"
          .types="${this._types}"
          .typesLocale="${this._typesLocale}"
        ></grampsjs-form-select-type>

        <h4 class="label">${this._('Enclosed By')}</h4>
        <grampsjs-form-select-object-list
          ?fixedMenuPosition="${this.fixedMenuPosition}"
          id="new-place-enclosed"
          objectType="place"
          .appState="${this.appState}"
        ></grampsjs-form-select-object-list>

        ${this._error
          ? html`<p class="error" role="alert">${this._error}</p>`
          : ''}
        <p class="right">
          <md-text-button
            type="button"
            ?disabled="${this._busy}"
            @click="${this._close}"
            >${this._('Cancel')}</md-text-button
          >
          <md-filled-button
            type="button"
            ?disabled="${this._busy}"
            @click="${this._create}"
            >${this._('Create place')}</md-filled-button
          >
        </p>
      </div>
    `
  }

  // the fields of the new place must not leak into the parent form's data
  _handleFormData(e) {
    e.stopPropagation()
    const {id} = e.composedPath()[0]
    if (id === 'new-place-type') {
      this._placeType = e.detail.data
    } else if (id === 'new-place-enclosed-list') {
      this._enclosedBy = e.detail.data
    }
  }

  async _handleOpen() {
    this._placeType = ''
    this._enclosedBy = []
    this._error = ''
    this._open = true
    this._fetchTypes()
    await this.updateComplete
    this.renderRoot.querySelector('#new-place-name')?.focus()
  }

  _close() {
    this._open = false
    this._error = ''
  }

  async _fetchTypes() {
    this._loadingTypes = true
    const [types, typesLocale] = await Promise.all([
      this.appState.apiGet('/api/types/'),
      this.appState.apiGet('/api/types/?locale=1'),
    ])
    this._loadingTypes = false
    if ('error' in types || 'error' in typesLocale) {
      this._error = types.error || typesLocale.error
      return
    }
    this._typesLocale = typesLocale.data || {}
    this._types = types.data || {}
  }

  _handleKey(e) {
    // Enter must not submit the surrounding form, it creates the place
    if (e.key === 'Enter') {
      e.preventDefault()
      e.stopPropagation()
      this._create()
    }
  }

  async _create() {
    if (this._busy) {
      return
    }
    const name = (
      this.renderRoot.querySelector('#new-place-name')?.value || ''
    ).trim()
    if (!name) {
      this._error = this._('This field is mandatory')
      return
    }
    this._busy = true
    this._error = ''
    const resp = await this.appState.apiPost(
      '/api/places/',
      {
        _class: 'Place',
        name: {_class: 'PlaceName', value: name},
        place_type: this._placeType || 'Unknown',
        placeref_list: this._enclosedBy.map(ref => ({_class: 'PlaceRef', ref})),
      },
      // the view reloads when the parent form is saved; reloading now could
      // re-render the open dialog
      {dbChanged: false}
    )
    this._busy = false
    const place = (Array.isArray(resp?.data) ? resp.data : []).find(
      obj => obj.new?._class === 'Place'
    )?.new
    if (!place) {
      this._error = resp?.error || this._('Error')
      return
    }
    if (!this._open) {
      // the form was cancelled while the place was being saved
      return
    }
    this._close()
    this.renderRoot
      .querySelector('.picker')
      ?.setObjects([
        {object_type: 'place', handle: place.handle, object: place},
      ])
  }

  reset() {
    this._close()
    this.renderRoot.querySelector('.picker')?.reset()
  }
}

window.customElements.define(
  'grampsjs-form-select-place',
  GrampsjsFormSelectPlace
)
