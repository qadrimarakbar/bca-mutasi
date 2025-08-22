const puppeteer = require('puppeteer-extra');
const StealthPlugin = require('puppeteer-extra-plugin-stealth');
puppeteer.use(StealthPlugin());
require('dotenv').config()

// --------------------------
//          variable
// --------------------------
const config = {
    headless: process.env.HEADLESS === 'true', // true =  close | false = open browser
    user_name: process.env.USER_NAME,
    user_pass: process.env.USER_PASS,
    url_bank: process.env.URL_BANK,
    mutasi_start_date: '01'
};

const EL = {
    BTN_LOGIN: '#btnSubmit',
    LABEL_SALDO: 'body > table:nth-child(3) > tbody > tr:nth-child(2) > td:nth-child(4) > div > font',
    TABLE_MUTASI: 'body > table:nth-child(4) > tbody > tr:nth-child(2) > td > table',
    FRAME_MENU: 'html > frameset > frameset > frame:nth-child(1)',
    MUTASI_SELECT_START_DATE: '#startDt',
    INPUT_USER_ID: '#txt_user_id',
    INPUT_USER_PASS: '#txt_pswd'
};

const UserAgents = [
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/58.0.3029.110 Safari/537.3',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:91.0) Gecko/20100101 Firefox/91.0',
    'Mozilla/5.0 (Windows NT 10.0; WOW64; Trident/7.0; AS; rv:11.0) like Gecko',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/94.0.4606.61 Safari/537.36',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/100.0.9999.99 Safari/537.36',
];
const randAgent = Math.floor(Math.random() * 6);
const userAgent = UserAgents[randAgent];

const setLog = async (txtMessage) => {
    console.log(txtMessage);
}

const runBCA = async () => {

    var TheRespon = {
        status: true,
        message: '',
        data: {
            saldo: false,
            mutasi: []
        }
    };

    const browser = await puppeteer.launch({
        headless: config.headless,
        timeout: 120000,
        args: [
            '--no-sandbox',
            '--disable-setuid-sandbox',
            '--disable-gpu'
        ],
        slowMo: 50
    });

    const page = await browser.newPage();
    await page.setUserAgent(userAgent);
    await setLog('✔ Open page');

    await page.goto(config.url_bank, { timeout: 60000 });

    await setLog('✔ Set user pass');
    await page.type(EL.INPUT_USER_ID, config.user_name, { delay: 20 });
    await page.type(EL.INPUT_USER_PASS, config.user_pass, { delay: 20 });

    try {
        await new Promise(resolve => setTimeout(resolve, 3000));
        await setLog('✔ Klik login');
        await Promise.all([
            page.click(EL.BTN_LOGIN),
            page.waitForNavigation()
        ]);

        await new Promise(resolve => setTimeout(resolve, 3000));

        await setLog('✔ Menunggu hingga frame menu ditemukan');
        await page.waitForSelector(EL.FRAME_MENU);
        await setLog('✔ Frame menu is ready');

        const coordinateInfoRek = { x: 25, y: 257 };
        await new Promise(resolve => setTimeout(resolve, 3000));
        await setLog('✔ Klik informasi rekening');
        await page.mouse.click(coordinateInfoRek.x, coordinateInfoRek.y);
        await new Promise(resolve => setTimeout(resolve, 3000));

        const coordinateCekSaldo = { x: 55, y: 110 };
        await setLog('✔ Klik informasi saldo');
        await page.mouse.click(coordinateCekSaldo.x, coordinateCekSaldo.y);
        await new Promise(resolve => setTimeout(resolve, 3000));

        let frameAtm = await page.frames().find(frame => frame.name() === 'atm');
        let textSaldo = await frameAtm.waitForSelector(EL.LABEL_SALDO);
        textSaldo = await textSaldo.evaluate(element => element.textContent);
        TheRespon.data.saldo = textSaldo.trim();
        await new Promise(resolve => setTimeout(resolve, 3000));

        const coordinateMutasiRek = { x: 55, y: 122 };
        await setLog('✔ Klik mutasi rekening');
        await page.mouse.click(coordinateMutasiRek.x, coordinateMutasiRek.y);
        await new Promise(resolve => setTimeout(resolve, 3000));

        frameAtm = await page.frames().find(frame => frame.name() === 'atm');
        await frameAtm.waitForSelector(EL.MUTASI_SELECT_START_DATE);

        await setLog('✔ Set start date ' + config.mutasi_start_date);

        const selectElement = await frameAtm.$(EL.MUTASI_SELECT_START_DATE);
        await selectElement.select(config.mutasi_start_date);
        await new Promise(resolve => setTimeout(resolve, 2000));

        const coordinateBtnLihatMutasiRek = { x: 545, y: 303 };
        await setLog('✔ Klik btn lihat mutasi rekening');
        await page.mouse.click(coordinateBtnLihatMutasiRek.x, coordinateBtnLihatMutasiRek.y);
        await new Promise(resolve => setTimeout(resolve, 5000));

        await setLog('✔ Cek table mutasi');
        frameAtm = await page.frames().find(frame => frame.name() === 'atm');

        const arrTable = await frameAtm.evaluate((elTable) => {

            const trElements = document.querySelectorAll(elTable + ' tr');
            const tableData = [];

            trElements.forEach((tr) => {
                const tdElements = tr.querySelectorAll('td');
                const rowData = [];

                tdElements.forEach((td) => {
                    rowData.push(td.textContent.trim().replace(/\n/g, ''));
                });

                tableData.push(rowData);
            });

            return tableData;

        }, EL.TABLE_MUTASI);

        // console.log(arrTable);
        if (Array.isArray(arrTable) && arrTable.length > 0 && arrTable[0].includes('Saldo')) {
            arrTable.forEach((mutasiData, index) => {
                if (index > 0 && mutasiData[4] == 'CR') {
                    TheRespon.data.mutasi.push({
                        amount: mutasiData[3].replace(/,/g, ""),
                        keterangan: mutasiData[1],
                        saldo: mutasiData[5].replace(/,/g, ""),
                        tanggal: mutasiData[0],
                    });
                }
            });

            await setLog('✔ Terdapat data mutasi ' + TheRespon.data.mutasi.length);
        }
        else {
            await setLog('✖ Tidak ada data mutasi');
        }

        await new Promise(resolve => setTimeout(resolve, 3000));
        const coordinateBtnLogout = { x: 680, y: 26 };
        await setLog('✔ Klik btn logout');
        await page.mouse.click(coordinateBtnLogout.x, coordinateBtnLogout.y);
        await new Promise(resolve => setTimeout(resolve, 6000));

        await setLog('✔ Logout');
        await browser.close();
        await setLog('✔ Browser close');

        return TheRespon;
    }
    catch (error) {

        await setLog('✖ Error:', error.message);
        TheRespon.status = false;
        TheRespon.message = error.message;

        await browser.close();
        await setLog('✔ Browser close');

        return TheRespon;
    }
}

const main = async () => {
    const theRes = await runBCA();
    await setLog(`✔ Selesai`);
}
main();