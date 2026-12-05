const generalData = [
    {
        id: "COMIC-001",
        name: "City Unwind #1",
        country: "Chinese",
        stars: 5,
        desc: "City Unwind : The Technical Twilight",
        image: "event/sunset/comic/comic_cover.png",
        color: "red",
        pages: [
            "Comic/1.jpg",
            "Comic/2.jpg",
            "Comic/3.jpg",
            "Comic/4.jpg",
            "Comic/5.jpg",
            "Comic/6.jpg",
            "Comic/7.jpg"
        ]
    },
    {
        id: "COMIC-son",
        name: "Coming Son",
        country: "Unknown",
        stars: 5,
        desc: "Status: Awaiting Deployment...",
        image: "coming/comingson.png",
        color: "red",
        pages: [
            "Comic/1.jpg",
            "Comic/2.jpg",
            "Comic/3.jpg",
            "Comic/4.jpg",
            "Comic/5.jpg",
            "Comic/6.jpg",
            "Comic/7.jpg"
        ]
    }
];

let selectedComicPages = [];
let pageFlipInstance = null;

function openCharacterSelect() {
    const screen = document.getElementById('characterScreen');
    const grid = document.getElementById('characterGrid');
    screen.classList.remove('hidden');

    grid.innerHTML = '';
    document.getElementById('btnOpenComic').classList.add('hidden');

    generalData.forEach(char => {
        const item = document.createElement('div');
        item.className = 'char-grid-item';
        item.style.padding = '0';
        item.style.cursor = 'pointer';

        item.innerHTML = `
            <div style="width:100%; height:60px; overflow:hidden; background:#000;">
                <img src="${char.image}" onerror="this.src='https://via.placeholder.com/100x120/333/fff?text=?'" style="width:100%; height:100%; object-fit:cover; filter: grayscale(50%);">
            </div>
            <div style="font-size:6px; color:gold; padding: 2px 0; text-align:center;">${"★".repeat(char.stars)}</div>
        `;
        item.onclick = () => showGeneralDossier(char, item);
        grid.appendChild(item);
    });
}

function showGeneralDossier(char, element) {
    document.querySelectorAll('.char-grid-item').forEach(el => {
        el.classList.remove('selected');
        el.querySelector('img').style.filter = 'grayscale(50%)';
    });
    element.classList.add('selected');
    element.querySelector('img').style.filter = 'grayscale(0%)';

    document.getElementById('charBigImg').innerHTML = `<img src="${char.image}" onerror="this.src='https://via.placeholder.com/100x120/333/fff?text=?'" style="width:100%; height:100%; object-fit:cover;">`;
    document.getElementById('charName').innerText = char.name;
    document.getElementById('charRankStars').innerText = "★".repeat(char.stars);
    document.getElementById('charIdTag').innerText = `ID: ${char.id}`;
    document.getElementById('charCountry').innerText = `COUNTRY: ${char.country}`;
    document.getElementById('charDesc').innerText = char.desc;

    selectedComicPages = char.pages;
    document.getElementById('btnOpenComic').classList.remove('hidden');
}

function openFlipbook() {
    if (!selectedComicPages || selectedComicPages.length === 0) return;

    const flipOverlay = document.getElementById('flipbookOverlay');
    const bookViewer = document.getElementById('bookViewer');
    if (pageFlipInstance) {
        try {
            pageFlipInstance.destroy();
        } catch (e) {
            console.log("Cleanup old instance");
        }
        pageFlipInstance = null;
    }
    flipOverlay.classList.remove('hidden');
    bookViewer.innerHTML = '<div id="flipbookCanvas"></div>';
    const canvas = document.getElementById('flipbookCanvas');
    selectedComicPages.forEach(pageUrl => {
        const pageDiv = document.createElement('div');
        pageDiv.className = 'page';
        pageDiv.innerHTML = `<img src="${pageUrl}" style="width:100%; height:100%; object-fit:contain;">`;
        canvas.appendChild(pageDiv);
    });
    setTimeout(() => {
        pageFlipInstance = new St.PageFlip(canvas, {
            width: 350,
            height: 500,
            size: "stretch",
            minWidth: 250,
            maxWidth: 450,
            minHeight: 400,
            maxHeight: 600,
            showCover: true,
            maxShadowOpacity: 0.5,
            usePortrait: true,
            mobileScrollSupport: false,
            startPage: 0
        });

        pageFlipInstance.loadFromHTML(canvas.querySelectorAll('.page'));
    }, 50);
}

function closeFlipbook() {
    const flipOverlay = document.getElementById('flipbookOverlay');
    const bookViewer = document.getElementById('bookViewer');

    flipOverlay.classList.add('hidden');
    if (pageFlipInstance) {
        pageFlipInstance.destroy();
        pageFlipInstance = null;
    }
    bookViewer.innerHTML = '';
}