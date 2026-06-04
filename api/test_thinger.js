const axios = require('axios');
const https = require('https');

const accountTokens = {
    "c4h10": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJqdGkiOiJUb2tlbl9CYWNrZW5kIiwic3ZyIjoiYXAtc291dGhlYXN0LmF3cy50aGluZ2VyLmlvIiwidXNyIjoiYzRoMTAifQ.weud__unpij0kpWSGdS6adz6Eo8pfoMBVLkPe-nZ-08",
    "c4h10V2": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJqdGkiOiJUb2tlbl9CYWNrZW5kXzIiLCJzdnIiOiJhcC1zb3V0aGVhc3QuYXdzLnRoaW5nZXIuaW8iLCJ1c3IiOiJjNGgxMFYyIn0.hAg5NIxiXexTe05Lz9ox9CoRwlTBUW9dnPvWDcZBohU"
};

async function test() {
    const httpsAgent = new https.Agent({ rejectUnauthorized: false });
    const url = 'https://ap-southeast.aws.thinger.io/v1/users/c4h10/buckets/bucket_grow1/data?items=1&sort=desc';
    try {
        const res = await axios.get(url, {
            headers: { 'Authorization': `Bearer ${accountTokens["c4h10"]}` },
            httpsAgent
        });
        console.log("SUCCESS:", JSON.stringify(res.data).substring(0, 200));
    } catch(err) {
        console.log("ERROR STATUS:", err.response ? err.response.status : err.message);
        console.log("ERROR DATA:", err.response ? err.response.data : '');
    }
}
test();
