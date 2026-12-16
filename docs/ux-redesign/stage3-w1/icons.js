/* Индивидуальная геометрическая иконография «КиберЩит-55» (строгая сетка 20x20, штрих 1.6px) */
(function () {
  function svg(inner, size) {
    var s = size || 16;
    return (
      '<svg width="' + s + '" height="' + s + '" viewBox="0 0 20 20" fill="none" ' +
      'xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style="display:block;flex-shrink:0;">' +
      inner + '</svg>'
    );
  }

  window.CS_ICONS = {
    brand: svg(
      '<path d="M10 2.2L16.5 4.8V9.7C16.5 13.7 13.7 16.9 10 18C6.3 16.9 3.5 13.7 3.5 9.7V4.8L10 2.2Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>' +
      '<path d="M7.2 10L9.2 12L13 8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>',
      18
    ),
    search: svg(
      '<circle cx="9" cy="9" r="5.2" stroke="currentColor" stroke-width="1.6"/>' +
      '<path d="M13 13L16.8 16.8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>'
    ),
    collapseLeft: svg(
      '<rect x="2.8" y="3.5" width="14.4" height="13" rx="2.5" stroke="currentColor" stroke-width="1.5"/>' +
      '<path d="M7.5 3.8V16.2" stroke="currentColor" stroke-width="1.5"/>' +
      '<path d="M13 8L10.8 10L13 12" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>'
    ),
    collapseRight: svg(
      '<rect x="2.8" y="3.5" width="14.4" height="13" rx="2.5" stroke="currentColor" stroke-width="1.5"/>' +
      '<path d="M7.5 3.8V16.2" stroke="currentColor" stroke-width="1.5"/>' +
      '<path d="M11 8L13.2 10L11 12" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>'
    ),
    plus: svg(
      '<path d="M10 4.2V15.8M4.2 10H15.8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>'
    ),
    tasks: svg(
      '<rect x="3.5" y="4" width="13" height="12.5" rx="2" stroke="currentColor" stroke-width="1.5"/>' +
      '<path d="M7 8.5H13M7 12H11" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>'
    ),
    report: svg(
      '<path d="M5.2 3.2H11.8L15 6.4V16.8H5.2V3.2Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>' +
      '<path d="M11.5 3.4V6.6H14.8" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>' +
      '<path d="M7.6 10.2H12.4M7.6 13H10.8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>'
    ),
    folder: svg(
      '<path d="M3 5.5C3 4.7 3.7 4 4.5 4H8.2L9.8 5.6H15.5C16.3 5.6 17 6.3 17 7.1V14.5C17 15.3 16.3 16 15.5 16H4.5C3.7 16 3 15.3 3 14.5V5.5Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>'
    ),
    chat: svg(
      '<path d="M4 5.2C4 4.3 4.7 3.6 5.6 3.6H14.4C15.3 3.6 16 4.3 16 5.2V11.8C16 12.7 15.3 13.4 14.4 13.4H8L4.8 16.2V13.4H5.6C4.7 13.4 4 12.7 4 11.8V5.2Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>'
    ),
    chevronDown: svg(
      '<path d="M5.5 8L10 12.5L14.5 8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>',
      14
    ),
    chevronRight: svg(
      '<path d="M8 5.5L12.5 10L8 14.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>',
      14
    ),
    plug: svg(
      '<circle cx="10" cy="10" r="3.2" stroke="currentColor" stroke-width="1.5"/>' +
      '<path d="M10 3.2V5.2M10 14.8V16.8M3.2 10H5.2M14.8 10H16.8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
      15
    ),
    logs: svg(
      '<path d="M3.5 5.5H16.5M3.5 10H12.5M3.5 14.5H14.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
      15
    ),
    stand: svg(
      '<rect x="3" y="4" width="14" height="12" rx="2.2" stroke="currentColor" stroke-width="1.5"/>' +
      '<path d="M6.5 8.5L8.8 10.5L6.5 12.5M10.5 12.5H13.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>',
      15
    ),
    clip: svg(
      '<path d="M12.8 6.8L7.6 12C6.8 12.8 6.8 14 7.6 14.8C8.4 15.6 9.6 15.6 10.4 14.8L15.4 9.8C16.7 8.5 16.7 6.3 15.4 5C14.1 3.7 11.9 3.7 10.6 5L5.2 10.4C3.5 12.1 3.5 14.9 5.2 16.6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
      15
    ),
    mic: svg(
      '<rect x="7.5" y="3.2" width="5" height="8.6" rx="2.5" stroke="currentColor" stroke-width="1.5"/>' +
      '<path d="M5 10.2C5 13 7.2 15 10 15C12.8 15 15 13 15 10.2M10 15V17.2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
      15
    ),
    send: svg(
      '<path d="M10 15.8V4.6M10 4.6L5.5 9.1M10 4.6L14.5 9.1" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>',
      15
    ),
    stop: svg(
      '<rect x="5.5" y="5.5" width="9" height="9" rx="1.8" fill="currentColor"/>',
      14
    ),
    expand: svg(
      '<path d="M12.5 4H16V7.5M7.5 16H4V12.5M16 4L11.5 8.5M4 16L8.5 11.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>',
      14
    ),
    close: svg(
      '<path d="M5.5 5.5L14.5 14.5M14.5 5.5L5.5 14.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
      14
    ),
    shieldAlert: svg(
      '<path d="M10 2.6L16.2 5V9.6C16.2 13.4 13.6 16.5 10 17.6C6.4 16.5 3.8 13.4 3.8 9.6V5L10 2.6Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>' +
      '<path d="M10 7V10.6M10 13.2H10.01" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
      15
    )
  };
})();
