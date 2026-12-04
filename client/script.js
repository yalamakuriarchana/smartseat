
const API_URL = "https://smartseat-882n.onrender.com";

let token = localStorage.getItem("smartseatToken") || "";
let currentUser = JSON.parse(
    localStorage.getItem("smartseatUser") || "null"
);

function updateLoginUI() {
    document.getElementById("logoutButton").hidden = !token;

    document.getElementById("authMessage").textContent =
        token ? `Logged in as ${currentUser?.name || "User"}` : "";
}

// LOGIN
async function login() {
    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    if (!email || !password) {
        document.getElementById("authMessage").textContent =
            "Please enter email and password.";
        return;
    }

    try {
        const response = await fetch(`${API_URL}/auth/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, password })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Login failed");
        }

        token = data.token;
        currentUser = data.user;

        localStorage.setItem("smartseatToken", token);
        localStorage.setItem("smartseatUser", JSON.stringify(currentUser));

        document.getElementById("authMessage").textContent =
            "Login successful!";

        updateLoginUI();
        loadEvents();

    } catch (error) {
        document.getElementById("authMessage").textContent =
            error.message;
    }
}

// LOGOUT
function logout() {
    token = "";
    currentUser = null;

    localStorage.removeItem("smartseatToken");
    localStorage.removeItem("smartseatUser");

    document.getElementById("eventsList").innerHTML = "";
    document.getElementById("bookingsList").innerHTML = "";
    document.getElementById("authMessage").textContent = "Logged out.";

    updateLoginUI();
}

// LOAD EVENTS
async function loadEvents() {
    const eventsList = document.getElementById("eventsList");
    eventsList.textContent = "Loading events...";

    try {
        const response = await fetch(`${API_URL}/events`);
        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Could not load events");
        }

        eventsList.innerHTML = "";

        if (!data.events || data.events.length === 0) {
            eventsList.textContent = "No events available.";
            return;
        }

        data.events.forEach(event => {
            const card = document.createElement("div");
            card.className = "event-card";

            const title = document.createElement("h3");
            title.textContent = event.title;

            const description = document.createElement("p");
            description.textContent = event.description || "";

            const location = document.createElement("p");
            location.textContent = `Location: ${event.location || "Not specified"}`;

            const date = document.createElement("p");
            date.textContent = `Date: ${new Date(event.event_date).toLocaleString()}`;

            const seats = document.createElement("p");
            seats.textContent = `Available seats: ${event.available_seats}`;

            card.append(title, description, location, date, seats);

            if (token && Number(event.available_seats) > 0) {
                const seatsInput = document.createElement("input");
                seatsInput.type = "number";
                seatsInput.min = "1";
                seatsInput.max = String(event.available_seats);
                seatsInput.value = "1";
                seatsInput.id = `seats-${event.id}`;
                seatsInput.placeholder = "Number of seats";

                const holdButton = document.createElement("button");
                holdButton.textContent = "Hold Seats";
                holdButton.addEventListener("click", () => {
                    createHold(event.id, seatsInput.value);
                });

                card.append(seatsInput, holdButton);
            }

            eventsList.appendChild(card);
        });

    } catch (error) {
        eventsList.textContent = error.message;
    }
}

// CREATE HOLD
async function createHold(eventId, seats) {
    if (!token) {
        alert("Please login first.");
        return;
    }

    const seatCount = Number(seats);

    if (!Number.isInteger(seatCount) || seatCount < 1) {
        alert("Enter a valid number of seats.");
        return;
    }

    try {
        const response = await fetch(`${API_URL}/holds/${eventId}`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`
            },
            body: JSON.stringify({ seats: seatCount })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Could not hold seats");
        }

        alert(
            `Seats held successfully! Hold ID: ${data.hold?.id ?? data.holdId ?? "Check server response"}`
        );

        loadEvents();

    } catch (error) {
        alert(error.message);
    }
}

// LOAD MY BOOKINGS
async function loadBookings() {
    if (!token) {
        alert("Please login first.");
        return;
    }

    const bookingsList = document.getElementById("bookingsList");
    bookingsList.textContent = "Loading bookings...";

    try {
        const response = await fetch(`${API_URL}/bookings/my-bookings`, {
            headers: {
                "Authorization": `Bearer ${token}`
            }
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Could not load bookings");
        }

        bookingsList.innerHTML = "";

        if (!data.bookings || data.bookings.length === 0) {
            bookingsList.textContent = "No bookings found.";
            return;
        }

        data.bookings.forEach(booking => {
            const card = document.createElement("div");
            card.className = "booking-card";

            const title = document.createElement("h3");
            title.textContent = booking.event_title;

            const details = document.createElement("p");
            details.textContent =
                `Booking ID: ${booking.booking_id} | Seats: ${booking.seats}`;

            const status = document.createElement("p");
            status.textContent = `Status: ${booking.booking_status}`;

            card.append(title, details, status);

            if (booking.booking_status === "confirmed") {
                const cancelButton = document.createElement("button");
                cancelButton.textContent = "Cancel Booking";
                cancelButton.addEventListener("click", () => {
                    cancelBooking(booking.booking_id);
                });

                card.appendChild(cancelButton);
            }

            bookingsList.appendChild(card);
        });

    } catch (error) {
        bookingsList.textContent = error.message;
    }
}

// CONFIRM BOOKING
async function confirmBooking(holdId) {
    if (!token) {
        alert("Please login first.");
        return;
    }

    // Generate one key and reuse it if this request is retried.
    const storageKey = `smartseat-idempotency-${holdId}`;
    let idempotencyKey = localStorage.getItem(storageKey);

    if (!idempotencyKey) {
        idempotencyKey = `smartseat-${holdId}-${Date.now()}`;
        localStorage.setItem(storageKey, idempotencyKey);
    }

    try {
        const response = await fetch(
            `${API_URL}/bookings/confirm/${holdId}`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`,
                    "Idempotency-Key": idempotencyKey
                },
                body: JSON.stringify({})
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Could not confirm booking");
        }

        alert(data.message || "Booking confirmed!");
        localStorage.removeItem(storageKey);

        loadEvents();
        loadBookings();

    } catch (error) {
        alert(error.message);
    }
}

// CANCEL BOOKING
async function cancelBooking(bookingId) {
    if (!confirm("Are you sure you want to cancel this booking?")) {
        return;
    }

    try {
        const response = await fetch(
            `${API_URL}/bookings/cancel/${bookingId}`,
            {
                method: "DELETE",
                headers: {
                    "Authorization": `Bearer ${token}`
                }
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Could not cancel booking");
        }

        alert(data.message || "Booking cancelled!");
        loadBookings();
        loadEvents();

    } catch (error) {
        alert(error.message);
    }
}

// INITIALIZE PAGE
updateLoginUI();
loadEvents();
