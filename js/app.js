const TAB_TITLES = {
  dashboard:"Dashboard", products:"Products", warehouse:"Warehouse", invoices:"Invoices", receipt:"Receipt",
  quotations:"Quotations", creditnotes:"Credit Notes", accounts:"Accounts", Expenses:"Expenses", profile:"Profile"
};
const PROFILE_KEY = "smart-stock-profile";
function renderDashboard(container) {
  const financials=getFinancialSummary();
  const stockValue=DB.products.reduce((sum,p)=>sum+p.stock*p.cost,0);
  const lowStock=DB.products.filter((p)=>p.stock<=p.reorder).length;
  container.innerHTML=`
    <div class="cards-grid">
      <div class="card"><div class="card-label">Paid sales, net of credits</div><div class="card-value positive">${money(financials.sales)}</div></div>
      <div class="card"><div class="card-label">Stock value</div><div class="card-value">${money(stockValue)}</div></div>
      <div class="card"><div class="card-label">Expenses</div><div class="card-value negative">${money(financials.expenses)}</div></div>
      <div class="card"><div class="card-label">Cost of goods sold</div><div class="card-value">${money(financials.costOfGoods)}</div></div>
      <div class="card"><div class="card-label">Estimated profit</div><div class="card-value ${financials.profit>=0?"positive":"negative"}">${money(financials.profit)}</div></div>
      <div class="card"><div class="card-label">Low stock</div><div class="card-value ${lowStock?"negative":""}">${lowStock}</div></div>
    </div>
    <div class="panel"><div class="panel-body two-col">
      <div><strong>Sent invoices outstanding</strong><br>${money(financials.outstanding)}</div>
      <div><strong>Draft invoices (not yet recognized)</strong><br>${money(financials.drafts)}</div>
    </div></div>
    <div class="two-col">
      <div class="panel"><div class="panel-header"><h2>Recent invoices</h2></div><div class="panel-body"><div class="table-wrap"><table><thead><tr><th>Number</th><th>Customer</th><th>Date</th><th class="text-right">Total</th></tr></thead><tbody>
      ${DB.invoices.slice().reverse().slice(0,5).map((i)=>`<tr><td>${escapeHTML(i.number)}</td><td>${escapeHTML(i.customer)}</td><td>${formatDate(i.date)}</td><td class="text-right">${money(i.total)}</td></tr>`).join("")||`<tr><td colspan="4" class="empty">No invoices yet</td></tr>`}</tbody></table></div></div></div>
      <div class="panel"><div class="panel-header"><h2>Low stock</h2></div><div class="panel-body"><div class="table-wrap"><table><thead><tr><th>Product</th><th class="text-right">Stock</th><th class="text-right">Reorder</th></tr></thead><tbody>
      ${DB.products.filter((p)=>p.stock<=p.reorder).map((p)=>`<tr><td>${escapeHTML(p.name)}</td><td class="text-right">${p.stock}</td><td class="text-right">${p.reorder}</td></tr>`).join("")||`<tr><td colspan="3" class="empty">All stocked up</td></tr>`}</tbody></table></div></div></div>
    </div>`;
}
function renderProfile(container) {
  const fields=["name","email","phone","jobTitle","shiftNotes","staffId","branch","workSchedule","photo","initials"];
  let profile=Object.fromEntries(fields.map((field)=>[field,""]));
  try {
    const saved=localStorage.getItem(PROFILE_KEY);
    if(saved){
      const parsed=JSON.parse(saved);
      if(!parsed||typeof parsed!=="object"||Array.isArray(parsed))throw new Error("Saved profile data is invalid.");
      fields.forEach((field)=>{profile[field]=typeof parsed[field]==="string"?parsed[field]:"";});
    }
  } catch(error) {
    console.error("Could not load profile.",error);
    toast(`Could not load profile: ${error.message}`,"error");
  }
  container.innerHTML=`
    <div class="panel"><div class="panel-header"><h2>Profile details</h2></div><div class="panel-body">
      <div class="profile-page-header">
        <button type="button" id="profileAvatarPreview" class="profile-page-avatar" aria-label="Change profile photo" aria-describedby="profilePhotoHelp"></button>
        <input id="profilePhoto" type="file" accept="image/jpeg,image/png,image/webp" hidden>
        <div><h2>${escapeHTML(profile.name||"Your profile")}</h2><p>${escapeHTML(profile.email||"Add your contact details below.")}</p>
          <small id="profilePhotoHelp">Click the avatar to change your photo. JPEG, PNG or WebP, up to 1 MB. Save your profile to keep changes.</small>
        </div>
      </div>
      <form id="profileForm" class="form-grid">
        <div class="field"><label for="profileName">Name</label><input id="profileName" name="name" value="${escapeHTML(profile.name)}" required></div>
        <div class="field"><label for="profileEmail">Email</label><input id="profileEmail" name="email" type="email" value="${escapeHTML(profile.email)}"></div>
        <div class="field"><label for="profilePhone">Phone Number</label><input id="profilePhone" name="phone" type="tel" value="${escapeHTML(profile.phone)}"></div>
        <div class="field"><label for="profileJobTitle">Job Title</label><input id="profileJobTitle" name="jobTitle" value="${escapeHTML(profile.jobTitle)}"></div>
        <div class="field"><label for="profileStaffId">Staff ID</label><input id="profileStaffId" name="staffId" value="${escapeHTML(profile.staffId)}"></div>
        <div class="field"><label for="profileBranch">Assigned branch or location</label><input id="profileBranch" name="branch" value="${escapeHTML(profile.branch)}"></div>
        <div class="field full"><label for="profileSchedule">Work schedule</label><textarea id="profileSchedule" name="workSchedule">${escapeHTML(profile.workSchedule)}</textarea></div>
        <div class="field full"><label for="profileNotes">Shift Notes</label><textarea id="profileNotes" name="shiftNotes">${escapeHTML(profile.shiftNotes)}</textarea></div>
        <div class="field full"><button class="btn" type="submit">Save profile</button></div>
      </form>
    </div></div>`;
  const form=document.getElementById("profileForm");
  const photoInput=document.getElementById("profilePhoto");
  const preview=document.getElementById("profileAvatarPreview");
  let photo=profile.photo;
  let readVersion=0;
  let reading=false;
  const updatePreview=()=>{
    preview.replaceChildren();
    if(/^data:image\/(jpeg|png|webp);base64,[a-z0-9+/=]+$/i.test(photo)){
      const image=document.createElement("img");
      image.src=photo;
      image.alt="Profile photo";
      preview.appendChild(image);
    } else {
      preview.textContent=profile.initials||"U";
    }
  };
  updatePreview();
  preview.addEventListener("click",()=>photoInput.click());
  photoInput.addEventListener("change",()=>{
    const version=++readVersion;
    const file=photoInput.files[0];
    photoInput.value="";
    reading=false;
    if(!file)return;
    if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>1024*1024||file.size===0){
      toast("Choose a JPEG, PNG or WebP photo up to 1 MB.","error");
      return;
    }
    reading=true;
    const reader=new FileReader();
    reader.onload=()=>{
      if(version!==readVersion)return;
      reading=false;
      photo=reader.result;
      updatePreview();
    };
    reader.onerror=()=>{
      if(version!==readVersion)return;
      reading=false;
      photoInput.value="";
      toast("Could not read the selected photo.","error");
    };
    reader.readAsDataURL(file);
  });
  form.addEventListener("submit",(event)=>{
    event.preventDefault();
    if(!form.reportValidity())return;
    if(reading){toast("Please wait for the photo to finish loading.","error");return;}
    const data=Object.fromEntries(new FormData(form));
    Object.keys(data).forEach((field)=>{data[field]=data[field].trim();});
    data.photo=photo;
    data.initials=profile.initials||data.name.split(/\s+/).map((part)=>part[0]).join("").slice(0,3).toUpperCase();
    try {
      localStorage.setItem(PROFILE_KEY,JSON.stringify(data));
    } catch(error) {
      console.error("Could not save profile.",error);
      toast(`Could not save profile: ${error.message}`,"error");
      return;
    }
    toast("Profile saved","success");
    renderProfile(container);
  });
}
function navigate(tab) {
  const selected=TAB_TITLES[tab]?tab:"dashboard";
  if(["invoices","receipt","warehouse","creditnotes"].includes(selected)) document.getElementById("salesMenu").open=true;
  document.querySelectorAll(".nav-item").forEach((item)=>item.classList.toggle("active",item.dataset.tab===selected));
  document.getElementById("pageTitle").textContent=TAB_TITLES[selected];
  document.getElementById("topbarActions").innerHTML="";
  if(location.hash!==`#${selected}`) location.hash=selected;
  const content=document.getElementById("content");
  const render={dashboard:renderDashboard,products:renderProducts,warehouse:renderWarehouse,invoices:renderInvoices,receipt:renderReceipts,quotations:renderQuotations,creditnotes:renderCreditNotes,accounts:renderAccounts,utilities:renderUtilities,profile:renderProfile};
  render[selected](content);
}
document.querySelectorAll(".nav-item").forEach((item)=>{
  item.addEventListener("click",(event)=>{
    event.preventDefault();
    if(item.getAttribute("aria-disabled")==="true")return;
    navigate(item.dataset.tab);
    if(item.dataset.tab==="invoices") editInvoice();
  });
});
window.addEventListener("hashchange",()=>navigate(location.hash.slice(1)));
document.addEventListener("DOMContentLoaded",()=>{
  initTheme();
  document.getElementById("logoutBtn").addEventListener("click",logOut);
  if(!initAuth()) return;
  navigate(location.hash.slice(1)||"dashboard");
});
