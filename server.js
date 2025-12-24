const express = require('express');
const cors = require('cors');
const fetch = require('node-fetch');
const bodyParser = require('body-parser');
require('dotenv').config();

const app = express();
const PORT = 3000;

const STORE_HASH = process.env.STORE_HASH;
const API_TOKEN = process.env.API_TOKEN;
const API_BASE = `https://api.bigcommerce.com/stores/${STORE_HASH}/v2`;
console.log('STORE_HASH:', STORE_HASH);
console.log('API_TOKEN:', API_TOKEN);

app.use(cors());
app.use(bodyParser.json());
// Incoming request logger (shows incoming API calls to this middleware)
app.use((req, res, next) => {
    console.log(`[IN] ${req.method} ${req.originalUrl}`);
    next();
});

app.post('/api/update-po', async (req, res) => {
    const { orderId, appendText, poNumber } = req.body;
    
    const textToAppend = appendText || (poNumber ? `PO: ${poNumber}` : null);

    if (!orderId || !textToAppend) {
        return res.status(400).json({ error: 'Missing orderId or textToAppend' });
    }

    try {
        const getResponse = await fetch(`${API_BASE}/orders/${orderId}`, {
            method: 'GET',
            headers: {
                'X-Auth-Token': API_TOKEN,
                'Accept': 'application/json'
            }
        });

        if (!getResponse.ok) {
            const errText = await getResponse.text();
            throw new Error(`BigCommerce GET Error: ${errText}`);
        }

        const orderData = await getResponse.json();
        const currentNotes = orderData.staff_notes || '';
        const currentMessage = orderData.customer_message || '';

        if ((currentNotes.includes(textToAppend)) || (currentMessage.includes(textToAppend))) {
            return res.json({ success: true, message: 'Already updated' });
        }

        const newNotes = currentNotes ? `${currentNotes} \n${textToAppend}` : textToAppend;
        const newMessage = currentMessage ? `${currentMessage} \n${textToAppend}` : textToAppend;

        const updateResponse = await fetch(`${API_BASE}/orders/${orderId}`, {
            method: 'PUT',
            headers: {
                'X-Auth-Token': API_TOKEN,
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            body: JSON.stringify({ 
                staff_notes: newNotes,
                customer_message: newMessage
            })
        });

        if (!updateResponse.ok) {
            const errText = await updateResponse.text();
            throw new Error(`BigCommerce PUT Error: ${errText}`);
        }

        const updateData = await updateResponse.json();
        res.json({ success: true, order: updateData });

    } catch (error) {
        console.error('Server Error:', error.message);
        res.status(500).json({ error: error.message });
    }
});

app.listen(PORT, () => {
    console.log(`Middleware Server running on http://localhost:${PORT}`);
});
