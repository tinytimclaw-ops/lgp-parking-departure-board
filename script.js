// LGP Departure Board Landing Page

// Airport lookup
const AIRPORT_NAMES = {
  LHR: "Heathrow", LGW: "Gatwick", MAN: "Manchester", STN: "Stansted",
  LTN: "Luton", BHX: "Birmingham", EDI: "Edinburgh", BRS: "Bristol",
  NCL: "Newcastle", LBA: "Leeds Bradford", EMA: "East Midlands",
  LPL: "Liverpool", GLA: "Glasgow", EXT: "Exeter", LCY: "London City",
};
const DEFAULT_AIRPORT = "Airport";

// State
let departCode = "";
let airportName = DEFAULT_AIRPORT;
let selectedDestination = null;
let selectedFlight = null;
let availableDestinations = [];
let inDateManuallyChanged = false;

// Initialize
document.addEventListener("DOMContentLoaded", () => {
  initializeBranding();
  initializeDates();
  initializeDisplays();
  updateTerminalTime();
  setInterval(updateTerminalTime, 1000);
});

// Branding
function initializeBranding() {
  const urlParams = new URLSearchParams(window.location.search);
  departCode = (urlParams.get("Location") || urlParams.get("location") || "").toUpperCase();
  airportName = AIRPORT_NAMES[departCode] || DEFAULT_AIRPORT;

  document.title = `${airportName} Parking`;
  document.getElementById("airportName").textContent = airportName.toUpperCase();
  document.getElementById("airportNameCTA").textContent = airportName;
}

// Terminal Time (GMT)
function updateTerminalTime() {
  const now = new Date();
  const hours = String(now.getUTCHours()).padStart(2, '0');
  const mins = String(now.getUTCMinutes()).padStart(2, '0');
  const secs = String(now.getUTCSeconds()).padStart(2, '0');
  document.getElementById("terminalTime").textContent = `${hours}:${mins}:${secs} GMT`;
}

// Date helpers
function datePlus(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().split("T")[0];
}

function defaultInFromOut(outDateStr) {
  const d = new Date(outDateStr);
  d.setDate(d.getDate() + 8);
  return d.toISOString().split("T")[0];
}

function formatDisplayDate(dateStr) {
  if (!dateStr) return "";
  const d = new Date(dateStr + 'T00:00:00');
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
}

// Initialize dates
function initializeDates() {
  const outDateInput = document.getElementById("outDate");
  const inDateInput = document.getElementById("inDate");

  outDateInput.value = datePlus(1);
  inDateInput.value = datePlus(9);

  // Set min dates
  outDateInput.min = new Date().toISOString().split("T")[0];
  inDateInput.min = datePlus(1);

  // Track manual changes
  inDateInput.addEventListener("change", () => {
    inDateManuallyChanged = true;
    updateDisplay('inDate');
  });

  outDateInput.addEventListener("change", () => {
    if (!inDateManuallyChanged) {
      inDateInput.value = defaultInFromOut(outDateInput.value);
      updateDisplay('inDate');
    }
    inDateInput.min = outDateInput.value;
    updateDisplay('outDate');
  });
}

// Initialize displays
function initializeDisplays() {
  // Initialize with default values
  updateDisplay('outDate');
  updateDisplay('outTime');
  updateDisplay('inDate');
  updateDisplay('inTime');
}

// Update flip display
function updateDisplay(fieldId) {
  const input = document.getElementById(fieldId);
  const display = document.getElementById(fieldId + 'Display');
  const content = display.querySelector('.flip-content');

  let value = input.value;

  if (fieldId.includes('Date')) {
    value = formatDisplayDate(value);
  }

  if (value) {
    content.textContent = value;
    display.classList.add('has-value');

    // Trigger flip animation
    content.style.animation = 'none';
    setTimeout(() => {
      content.style.animation = 'flip 0.6s ease-out';
    }, 10);
  }
}

// Date picker
function openDatePicker(fieldId) {
  const input = document.getElementById(fieldId);
  input.showPicker ? input.showPicker() : input.click();
}

// Time picker
function openTimePicker(fieldId) {
  const select = document.getElementById(fieldId);
  const display = document.getElementById(fieldId + 'Display');

  // Create custom time picker modal (simplified - using native select for now)
  select.style.position = 'fixed';
  select.style.top = '50%';
  select.style.left = '50%';
  select.style.transform = 'translate(-50%, -50%)';
  select.style.opacity = '1';
  select.style.pointerEvents = 'auto';
  select.style.zIndex = '10000';
  select.style.fontSize = '20px';
  select.style.padding = '20px';
  select.style.background = '#0d1117';
  select.style.color = '#ffd700';
  select.style.border = '3px solid #4a4a2a';
  select.style.borderRadius = '4px';

  select.focus();

  select.addEventListener('change', function handler() {
    select.style.position = 'absolute';
    select.style.opacity = '0';
    select.style.pointerEvents = 'none';
    updateDisplay(fieldId);
    select.removeEventListener('change', handler);
  }, { once: true });

  select.addEventListener('blur', function handler() {
    select.style.position = 'absolute';
    select.style.opacity = '0';
    select.style.pointerEvents = 'none';
    select.removeEventListener('blur', handler);
  }, { once: true });
}

// Flight selection
function skipFlight() {
  selectedFlight = null;
  const display = document.getElementById('flightDisplay');
  const content = display.querySelector('.flip-content');
  content.innerHTML = '<span class="optional-badge">SKIPPED</span><span>NO FLIGHT</span>';
  display.classList.add('has-value');
}

function selectFlight() {
  if (!departCode) {
    alert('Location parameter required for flight lookup. You can skip this step.');
    return;
  }

  const modal = document.getElementById('flightModal');
  modal.classList.add('active');
  loadDestinations();
}

function closeFlightModal() {
  const modal = document.getElementById('flightModal');
  modal.classList.remove('active');

  // Reset to destination step
  document.getElementById('destinationStep').classList.add('active');
  document.getElementById('flightStep').classList.remove('active');
}

// Destinations API
async function loadDestinations() {
  const loading = document.getElementById('destinationLoading');
  const list = document.getElementById('destinationList');

  loading.style.display = 'block';
  list.innerHTML = '';

  try {
    const flightDate = document.getElementById('outDate').value;
    const apiUrl = `https://flight.dock-yard.io/destinations?location=${departCode}&departDate=${flightDate}`;
    const response = await fetch(apiUrl);

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    availableDestinations = await response.json();
    renderDestinations();
  } catch (error) {
    console.error('Destinations error:', error);
    list.innerHTML = '<p style="text-align: center; color: #767d7d;">Unable to load destinations.</p>';
  } finally {
    loading.style.display = 'none';
  }
}

function renderDestinations() {
  const list = document.getElementById('destinationList');

  if (!availableDestinations || availableDestinations.length === 0) {
    list.innerHTML = '<p style="text-align: center; color: #767d7d;">No destinations found.</p>';
    return;
  }

  list.innerHTML = availableDestinations
    .map((dest, index) => `
      <div class="destination-card" onclick="selectDestination(${index})">
        <div class="destination-city">${dest.city || ""}</div>
        <div class="destination-country">${dest.country || ""}</div>
        <div class="destination-count">${dest.count || 0} FLIGHT${dest.count === 1 ? "" : "S"}</div>
      </div>
    `)
    .join("");
}

function selectDestination(index) {
  selectedDestination = availableDestinations[index];

  // Switch to flight step
  document.getElementById('destinationStep').classList.remove('active');
  document.getElementById('flightStep').classList.add('active');

  document.getElementById('flightStepTitle').textContent = `Flights to ${selectedDestination.city}`;

  loadFlights(selectedDestination.airports);
}

function backToDestinations() {
  document.getElementById('flightStep').classList.remove('active');
  document.getElementById('destinationStep').classList.add('active');
}

// Flights API
async function loadFlights(airportCodes) {
  const loading = document.getElementById('flightLoading');
  const list = document.getElementById('flightList');

  loading.style.display = 'block';
  list.innerHTML = '';

  try {
    const flightDate = document.getElementById('outDate').value;
    const destination = airportCodes.join(',');
    const apiUrl = `https://flight.dock-yard.io/searchDayFlights?location=${departCode}&destination=${destination}&departDate=${flightDate}&fullResults=true`;
    const response = await fetch(apiUrl);

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const flights = await response.json();
    renderFlights(flights);
  } catch (error) {
    console.error('Flights error:', error);
    list.innerHTML = '<p style="text-align: center; color: #767d7d;">Unable to load flights.</p>';
  } finally {
    loading.style.display = 'none';
  }
}

function renderFlights(flights) {
  const list = document.getElementById('flightList');

  if (!flights || flights.length === 0) {
    list.innerHTML = '<p style="text-align: center; color: #767d7d;">No flights found.</p>';
    return;
  }

  list.innerHTML = flights
    .slice(0, 30)
    .map((f) => {
      const code = (f.flight && f.flight.code) || "";
      const airline = (f.flight && f.flight.carrier && f.flight.carrier.name) || "";
      const depTime = (f.departure && f.departure.time) || "";
      const arrTime = (f.arrival && f.arrival.time) || "";
      const depIata = (f.departure && f.departure.airport_iata) || "";
      const arrIata = (f.arrival && f.arrival.airport_iata) || "";

      return `
        <div class="flight-card" onclick='chooseFlightData(${JSON.stringify(f).replace(/'/g, "&#39;")})'>
          <div class="flight-code">${code}</div>
          ${airline ? `<div class="flight-airline">${airline}</div>` : ""}
          <div class="flight-times">${depIata} ${depTime} → ${arrIata} ${arrTime}</div>
        </div>
      `;
    })
    .join("");
}

function chooseFlightData(flightData) {
  selectedFlight = flightData;

  const code = (flightData.flight && flightData.flight.code) || "";
  const airline = (flightData.flight && flightData.flight.carrier && flightData.flight.carrier.name) || "";

  const display = document.getElementById('flightDisplay');
  const content = display.querySelector('.flip-content');

  if (airline) {
    content.innerHTML = `${code}<br><small style="font-size: 12px; opacity: 0.7;">${airline}</small>`;
  } else {
    content.textContent = code;
  }

  display.classList.add('has-value');
  closeFlightModal();
}

// Submit search
function submitSearch() {
  const outDate = document.getElementById('outDate').value;
  const outTime = document.getElementById('outTime').value;
  const inDate = document.getElementById('inDate').value;
  const inTime = document.getElementById('inTime').value;

  if (!outDate || !inDate) {
    alert('Please select drop-off and collection dates.');
    return;
  }

  // URL params
  const urlParams = new URLSearchParams(window.location.search);
  const agent = urlParams.get('agent') || 'WY992';
  const adcode = urlParams.get('adcode') || '';
  const promotionCode = urlParams.get('promotionCode') || '';
  const flightCode = selectedFlight ? ((selectedFlight.flight && selectedFlight.flight.code) || 'default') : 'default';

  // Encode times
  const outTimeEncoded = outTime.replace(':', '%3A');
  const inTimeEncoded = inTime.replace(':', '%3A');

  // Domain resolution (LGP swaps www → app on live)
  const host = window.location.host;
  const isLocal = host.startsWith('127') || host.includes('github.io');
  const basedomain = isLocal ? 'www.holidayextras.com' : host.replace('www', 'app');

  // Build search URL
  const searchUrl = `https://${basedomain}/static/?selectProduct=cp&#/categories?agent=${agent}&ppts=&customer_ref=&lang=en&adults=2&depart=${departCode}&terminal=&arrive=&flight=${flightCode}&in=${inDate}&out=${outDate}&park_from=${outTimeEncoded}&park_to=${inTimeEncoded}&filter_meetandgreet=&filter_parkandride=&children=0&infants=0&redirectReferal=carpark&from_categories=true&adcode=${adcode}&promotionCode=${promotionCode}`;

  window.location.href = searchUrl;
}
