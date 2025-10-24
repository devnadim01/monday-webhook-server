require('dotenv').config();
const express = require('express');
const mondaySdk = require('monday-sdk-js');

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3000;

// Monday SDK
const monday = mondaySdk();
monday.setToken(process.env.MONDAY_API_TOKEN);

// Route to trigger update
app.post('/update-status', async (req, res) => {
  try {
    const BOARD_ID = process.env.BOARD_ID;
    const GROUP_APPROVE = process.env.GROUP_APPROVE; // group_mkv13epy
    const GROUP_MATCH = process.env.GROUP_MATCH;     // group_mkx0xj28
    const GROUP_DECLINE = process.env.GROUP_DECLINE; // group_mkx0ns2d
    const TEXT_COLUMN = process.env.TEXT_COLUMN;     // text_mktydw60
    const STATUS_COLUMN = process.env.STATUS_COLUMN; // color_mkv4gmje
    const INVOICE_COLUMN = process.env.INVOICE_COLUMN; // invoice

    // Fetch items from all groups
    const query = `
      query {
        boards(ids: ${BOARD_ID}) {
          groups(ids: ["${GROUP_APPROVE}", "${GROUP_MATCH}", "${GROUP_DECLINE}"]) {
            id
            items {
              id
              column_values {
                id
                text
              }
            }
          }
        }
      }
    `;

    const response = await monday.api(query);
    const groups = response.data.boards[0].groups;

    const groupApprove = groups.find(g => g.id === GROUP_APPROVE)?.items || [];
    const groupMatch = groups.find(g => g.id === GROUP_MATCH)?.items || [];
    const groupDecline = groups.find(g => g.id === GROUP_DECLINE)?.items || [];

    // Step 1: Approve items if text matches
    for (const item of groupApprove) {
      const textValue = item.column_values.find(c => c.id === TEXT_COLUMN)?.text;
      const matched = groupMatch.find(gm => gm.column_values.find(c => c.id === TEXT_COLUMN)?.text === textValue);

      if (matched) {
        await monday.api(`
          mutation {
            change_column_value(
              item_id: ${item.id},
              board_id: ${BOARD_ID},
              column_id: "${STATUS_COLUMN}",
              value: "{\\"label\\":\\"Approved\\"}"
            ) { id }
          }
        `);
      }
    }

    // Step 2: Decline items if invoice matches
    for (const item of groupApprove) {
      const invoiceValue = item.column_values.find(c => c.id === INVOICE_COLUMN)?.text;
      const matched = groupDecline.find(gd => gd.column_values.find(c => c.id === INVOICE_COLUMN)?.text === invoiceValue);

      if (matched) {
        await monday.api(`
          mutation {
            change_column_value(
              item_id: ${item.id},
              board_id: ${BOARD_ID},
              column_id: "${STATUS_COLUMN}",
              value: "{\\"label\\":\\"Declined\\"}"
            ) { id }
          }
        `);
      }
    }

    res.status(200).send('Status update completed!');
  } catch (err) {
    console.error(err);
    res.status(500).send('Error updating status');
  }
});

// Health check
app.get('/', (req, res) => res.send('Server running!'));

// Start server
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
