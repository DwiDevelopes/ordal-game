
function renderItem(skin) {
    const item = document.createElement('div');
    item.className = 'gallery-item'; 

    item.innerHTML = `
        <div style="flex:1; display:flex; align-items:center; justify-content:center; width:100%;">
            <img src="${skin.image}" alt="${skin.name}">
        </div>
        <div style="text-align:center; width:100%; margin-bottom:5px;">
            <h4>${skin.name}</h4>
            <p>${skin.author}</p>
            <p style="color:gold;">★ ${skin.rating}</p>
        </div>
        <button class="btn-retro" onclick="viewSkin('${skin.id}')">VIEW</button>
    `;
    
    document.getElementById('galleryList').appendChild(item);
}