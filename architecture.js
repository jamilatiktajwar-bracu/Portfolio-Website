(() => {
  'use strict';
  const repos = {
    nexa: {
      title:'Nexa Machine', category:'SYSTEMS / NATIVE CORE',
      summary:'A portable C++20 VM and kernel core connected to Qt desktop, Android and iOS host applications.',
      url:'https://github.com/jamilatiktajwar-bracu/Nexa_Machine',
      flow:'Host apps → C API / sessions → shared C++ runtime → tests and CI',
      note:'Scope: an educational VM/kernel simulator, not a hypervisor or bootable operating system. Platform signing and physical-device acceptance are tracked separately.',
      layers:[
        ['01 / HOST','Host interfaces',[
          ['qt','DESKTOP UI','Qt 6 application','Profiles, source editor, execution controls and multi-session workspace.','The optional Qt frontend presents shared VM features without reimplementing instruction semantics.','Qt Widgets → VM manager, session GUI and workspace APIs.',['src/gui.cpp','src/session_gui.cpp','docs/PLATFORM_ARCHITECTURE.md']],
          ['android','ANDROID','Jetpack Compose','Native Android screens connected to the portable runtime through JNI.','The Android app uses the NDK/JNI boundary and Android storage APIs for local VM and disk bundles.','Compose → NexaNative → JNI → C API.',['mobile/android/app/src/main/java/com/nexa/machine/MainActivity.kt','mobile/android/app/src/main/java/com/nexa/machine/NexaNative.kt','mobile/android/jni/nexa_jni.cpp']],
          ['ios','IOS','SwiftUI application','Native iOS screens and session model around the portable VM API.','SwiftUI uses a bridging header and C ABI; host lifecycle rules still govern background execution.','SwiftUI → NexaSessionModel → C ABI.',['mobile/ios/NexaApp.swift','mobile/ios/NexaSessionModel.swift','mobile/ios/Nexa-Bridging-Header.h']]
        ]],
        ['02 / BOUNDARY','Portable bridge',[
          ['capi','INTEROP','C API façade','A native boundary for sessions, RAM, console, snapshots and virtual-disk operations.','The C ABI lets Swift and JNI call shared runtime functions without duplicating VM behavior.','Platform bindings → C API → shared C++ core.',['include/nexa/c_api.h','src/c_api.cpp']],
          ['sessions','WORKSPACE','Session manager','Independent VM sessions, metadata, lifecycle state and workspace operations.','The registry owns session identity and coordinates VM instances for desktop multi-session workspaces.','Host UI → SessionManager → individual VM instances.',['include/nexa/session_manager.hpp','src/session_manager.cpp','src/workspace.cpp']]
        ]],
        ['03 / CORE','Shared C++ runtime',[
          ['vm','EXECUTION','VM & assembler','Instruction execution, CPU state, guest memory access and source assembly.','The VM executes the project instruction set; the assembler translates source programs into executable instructions.','Session → assembler / VM → instruction execution.',['include/nexa/vm.hpp','src/vm.cpp','src/assembler.cpp']],
          ['kernel','OS MODEL','Kernel & memory','Guest processes, scheduling, virtual memory, synchronization and resource accounting.','Kernel components model OS concepts inside the VM; they do not control the host operating system.','Guest syscalls → kernel → memory manager.',['include/nexa/kernel.hpp','src/kernel.cpp','include/nexa/memory_manager.hpp','src/memory_manager.cpp']],
          ['storage','STORAGE','VFS & virtual disk','Guest file operations, disk-backed state, snapshots and recovery support.','Virtual filesystem and disk abstractions keep guest storage separate from the host filesystem.','Guest file operations → VFS → virtual disk / snapshot layer.',['include/nexa/vfs.hpp','src/vfs.cpp','include/nexa/virtual_disk.hpp','src/virtual_disk.cpp','include/nexa/snapshot_journal.hpp']]
        ]],
        ['04 / EVIDENCE','Validation',[
          ['tests','REGRESSION','Native test suite','Focused tests for VM, kernel, memory, sessions, snapshots and recovery.','Tests provide evidence for individual behaviors; they do not establish full platform or device acceptance.','Core modules → native regression and platform smoke tests.',['tests/vm_state_v5_tests.cpp','tests/kernel_tests.cpp','tests/memory_tests.cpp','tests/session_tests.cpp','tests/snapshot_journal_tests.cpp']],
          ['ci','AUTOMATION','CI & release workflows','Automated builds, platform checks, security analysis and release validation.','Signed artifacts, notarization, real-device persistence and full platform acceptance remain separate release checks.','Source changes → CI matrix → validation / optional release workflows.',['.github/workflows/ci.yml','.github/workflows/codeql.yml','.github/workflows/release.yml','docs/RELEASE_VALIDATION.md']]
        ]]
      ]
    },
    storyspace: {
      title:'StorySpace', category:'APPLICATION / WEB + JAVA',
      summary:'A story-discovery prototype with a responsive web/PWA client, Spring Boot API, domain services and database migrations.',
      url:'https://github.com/jamilatiktajwar-bracu/JAVA-OOPS',
      flow:'Web / platform clients → REST API → product services → persistence / adapters',
      note:'Scope: a working discovery prototype, not a production streaming service. Licensed media, production security, payment configuration and physical-device/store acceptance remain separate requirements; default provider adapters are disabled.',
      layers:[
        ['01 / CLIENTS','User experiences',[
          ['web','WEB / PWA','Discovery client','Browser experience with onboarding, personalized browse, library and playback UI.','The web app is primarily vanilla HTML, CSS and JavaScript, with API runtime configuration and a bounded offline shell.','Browser / PWA → API runtime → Spring Boot endpoints.',['STORYSPACE/web/index.html','STORYSPACE/web/app.js','STORYSPACE/web/api-runtime.js','STORYSPACE/web/README.md']],
          ['platforms','PLATFORM SCAFFOLDS','Native client wrappers','Desktop, mobile, tvOS and Android TV integration folders.','The repository includes Electron, Capacitor, SwiftUI and Android TV scaffolds; presence does not establish store or device release readiness.','Platform wrapper → shared web experience and configured API origin.',['STORYSPACE/platforms/README.md','STORYSPACE/platforms/desktop/main.cjs','STORYSPACE/platforms/mobile/capacitor.config.ts','STORYSPACE/platforms/tvos/StoryspaceTV/ContentView.swift','STORYSPACE/platforms/android-tv/README.md']]
        ]],
        ['02 / API','Application boundary',[
          ['rest','SPRING BOOT','REST controllers','Endpoints for authentication, catalogue, profiles, library, playback and admin workflows.','The Java 17 service is the API boundary shared by supported clients; deployments can bundle the web bundle and API together.','Client API calls → controllers → services and repositories.',['STORYSPACE/backend/src/main/java/io/storyspace/PlatformApplication.java','STORYSPACE/backend/src/main/java/io/storyspace/api/AuthController.java','STORYSPACE/backend/src/main/java/io/storyspace/api/CatalogController.java','STORYSPACE/backend/src/main/java/io/storyspace/api/LibraryController.java']],
          ['security','AUTHENTICATION','Token security','Signed bearer-token authentication and route-level authorization.','Passwords are BCrypt-hashed and private routes use signed bearer tokens; additional production controls are documented separately.','HTTP request → token filter → authenticated account and role checks.',['STORYSPACE/backend/src/main/java/io/storyspace/security/SecurityConfig.java','STORYSPACE/backend/src/main/java/io/storyspace/security/TokenAuthFilter.java','STORYSPACE/backend/src/main/java/io/storyspace/security/TokenService.java']]
        ]],
        ['03 / DOMAIN','Product services',[
          ['discovery','RECOMMENDATIONS','Discovery & catalogue','Catalogue, search, featured titles and preference-aware ranking.','Recommendation logic blends account preferences and library signals; repository seed content is fictional demo data.','Feed / search endpoints → catalogue and recommendation services.',['STORYSPACE/backend/src/main/java/io/storyspace/service/RecommendationService.java','STORYSPACE/backend/src/main/java/io/storyspace/catalog/Title.java','STORYSPACE/backend/src/main/java/io/storyspace/catalog/TitleRepository.java','STORYSPACE/backend/src/main/java/io/storyspace/config/SeedData.java']],
          ['library','MEMBER DATA','Accounts & library','Profiles, saved titles, ratings, playback progress and subscriptions.','Account-scoped library and progress endpoints store user data; export and deletion are explicit services.','Authenticated account → profile / library / subscription services.',['STORYSPACE/backend/src/main/java/io/storyspace/accounts/Account.java','STORYSPACE/backend/src/main/java/io/storyspace/library/LibraryItem.java','STORYSPACE/backend/src/main/java/io/storyspace/service/AccountDeletionService.java','STORYSPACE/backend/src/main/java/io/storyspace/service/SubscriptionService.java']],
          ['community','COMMUNITY','Social & moderation','Profiles, follows, reviews, helpful votes, reports and notifications.','Social visibility and moderation actions are controlled through account-scoped services and protected admin APIs.','Community requests → social / review services → moderation and notification records.',['STORYSPACE/backend/src/main/java/io/storyspace/social/SocialFollow.java','STORYSPACE/backend/src/main/java/io/storyspace/reviews/CommunityReview.java','STORYSPACE/backend/src/main/java/io/storyspace/reviews/ModerationEvent.java','STORYSPACE/backend/src/main/java/io/storyspace/notifications/NotificationService.java']],
          ['providers','MEDIA / PAYMENTS','Provider boundaries','Media ingest/delivery contracts, checkout, webhooks and subscription lifecycle.','Default ingest, delivery and payment adapters are disabled and fail closed until configured and verified.','Playback / checkout → provider interface → verified ingest or webhook event.',['STORYSPACE/backend/src/main/java/io/storyspace/media/MediaIngestProvider.java','STORYSPACE/backend/src/main/java/io/storyspace/media/MediaDeliveryProvider.java','STORYSPACE/backend/src/main/java/io/storyspace/payments/PaymentCheckoutProvider.java','STORYSPACE/backend/src/main/java/io/storyspace/payments/PaymentWebhookService.java']]
        ]],
        ['04 / DATA','Persistence & deployment',[
          ['database','DATABASE','H2 / PostgreSQL','Local H2 development persistence and PostgreSQL support with versioned migrations.','Flyway owns schema evolution and Hibernate validates the schema; production needs configured infrastructure and reviewed migrations.','Repositories → JPA → H2 or PostgreSQL; Flyway applies migrations.',['STORYSPACE/backend/README.md','STORYSPACE/backend/src/main/resources/application.yml','STORYSPACE/backend/src/main/resources/db/migration/V1__initial_schema.sql','STORYSPACE/backend/src/main/resources/db/migration/V15__payment_checkout_expiry.sql']],
          ['deploy','DEPLOYMENT','Web + API packaging','Docker image can bundle the static web client with the Spring Boot service.','The deployment guide describes a single-origin website/API package; hosted readiness depends on configured environment.','Build image → Spring Boot static resources + REST API.',['STORYSPACE/backend/Dockerfile','STORYSPACE/backend/DEPLOY-RENDER.md','STORYSPACE/README.md']]
        ]]
      ]
    },
    mac: {
      title:'MAC', category:'DESKTOP / DEBIAN + GNOME',
      summary:'A macOS-inspired desktop experiment layered on Debian and GNOME, with a browser prototype, shell extension, native utilities and a live-image build pipeline.',
      url:'https://github.com/jamilatiktajwar-bracu/MAC',
      flow:'Linux host → GNOME session → MAC extension and apps → ISO / VM tests',
      note:'Scope: MAC is a GNOME Shell extension and desktop experiment on Debian, not Apple macOS, a new Linux kernel or a standalone compositor. Live-session boot and real-hardware validation remain unfinished.',
      layers:[
        ['01 / FOUNDATION','Host platform',[
          ['debian','OPERATING SYSTEM','Debian 13 base','Linux kernel, drivers, system services and package management.','The native experiment targets Debian 13 with GNOME/Wayland; the host distribution provides the kernel and device drivers.','Debian packages → systemd services and GNOME session.',['README.md','docs/ARCHITECTURE.md','config/package-lists/mac-desktop.list.chroot']],
          ['gnome','DESKTOP SESSION','GNOME / Wayland','Mutter, GNOME Shell, session services and accessibility integration.','MAC builds on the existing GNOME compositor and window manager rather than replacing them.','Login session → GNOME Shell → extension API.',['docs/ARCHITECTURE.md','docs/GNOME-CONTROL-CENTER-INTEGRATION.md']]
        ]],
        ['02 / SHELL','MAC experience layer',[
          ['extension','GNOME EXTENSION','MAC Shell Extension','Custom panel, branding, launcher, dock and shell-level controls.','The native customization is a reversible extension inside GNOME Shell, not a replacement window manager.','GNOME extension points → MAC panel, dock and overview UI.',['shell/gnome-extension/extension.js','shell/gnome-extension/prefs.js','shell/gnome-extension/stylesheet.css','shell/README.md']],
          ['settings','PREFERENCES','Desktop settings','Extension preferences, schemas and system configuration defaults.','Preferences and dconf defaults configure the MAC layer without replacing host system files.','Preferences UI / dconf → extension settings and session defaults.',['shell/gnome-extension/schemas/org.gnome.shell.extensions.mac-shell.gschema.xml','config/includes.chroot/etc/dconf/db/local.d/00-mac']]
        ]],
        ['03 / APPS','Native & browser apps',[
          ['notes','NATIVE APP','MAC Notes','Python GTK Notes application with local multi-note persistence.','Storage unit tests and a GTK smoke test exist in CI; actual live-session interaction and screen-reader behavior need separate VM testing.','GTK app → notes storage module → local note files.',['apps/mac-notes/mac-notes.py','apps/mac-notes/notes_storage.py','apps/mac-notes/test_notes_storage.py']],
          ['browser','BROWSER PROTOTYPE','Desktop web demo','Browser-based boot, desktop, dock, launcher, windows and settings interactions.','This is a separate visual prototype; simulated controls do not operate the native host system.','Browser → prototype JavaScript / CSS, separate from the GNOME runtime.',['index.html','app.js','styles.css']],
          ['diagnostics','SYSTEM TOOLS','Diagnostics utility','Live-session collection of hardware, session and device diagnostics.','The diagnostics script is included in the live image for VM and device testing.','Live session → mac-diagnostics → system and device reports.',['scripts/collect-live-diagnostics.sh','config/includes.chroot/usr/bin/mac-diagnostics']]
        ]],
        ['04 / VALIDATION','Build & test pipeline',[
          ['iso','LIVE IMAGE','Debian ISO builder','Live-image configuration and ISO assembly scripts.','A successful ISO build does not prove that the guest reaches a working desktop.','Package configuration → live-build script → boot-image artifact.',['scripts/build-iso.sh','docs/BOOTABLE-ISO.md','config/package-lists/mac-desktop.list.chroot']],
          ['vm','VM / CI','Virtual-machine validation','QEMU, QMP, VirtualBox helper and native Notes smoke-test automation.','Live GNOME, UEFI and physical hardware acceptance remain separate and unfinished.','ISO artifact → VM smoke scripts → validation and diagnostics.',['.github/workflows/validate-prototype.yml','.github/workflows/build-iso.yml','scripts/run-qemu-smoke.sh','scripts/run-virtualbox-smoke.sh']]
        ]]
      ]
    }
  };
  const tabs=Array.from(document.querySelectorAll('[data-project]'));
  const lanes=document.getElementById('architectureLanes');
  const el=id=>document.getElementById(id);
  if(!lanes||!tabs.length)return;
  const linkFor=(base,path)=>base+'/blob/main/'+path.split('/').map(encodeURIComponent).join('/');
  const traceButton=el('traceFlowButton'),traceStatus=el('traceFlowStatus');
  let traceTimer=null,traceIndex=0;
  function stopTrace(message='Flow trace stopped'){
    if(traceTimer!==null)window.clearInterval(traceTimer);
    traceTimer=null;
    if(traceButton){traceButton.textContent='▶ Trace data flow';traceButton.setAttribute('aria-pressed','false');}
    if(traceStatus)traceStatus.textContent=message;
  }
  function traceStep(){
    const nodes=Array.from(lanes.querySelectorAll('.architecture-node'));
    if(!nodes.length)return;
    if(traceIndex>=nodes.length){stopTrace('Flow trace complete · select a module to inspect it');return;}
    const node=nodes[traceIndex++];node.click();
    traceStatus.textContent='Step '+traceIndex+' of '+nodes.length+' · '+node.querySelector('b').textContent;
    if(traceIndex===nodes.length){window.setTimeout(()=>{if(traceTimer!==null)stopTrace('Flow trace complete · '+nodes.length+' modules visited');},850);}
  }
  function startTrace(){
    stopTrace('Preparing flow trace');traceIndex=0;
    const nodes=lanes.querySelectorAll('.architecture-node');
    if(!nodes.length)return;
    traceButton.textContent='■ Stop trace';traceButton.setAttribute('aria-pressed','true');
    traceStatus.textContent='Following '+nodes.length+' modules through the architecture';
    traceStep();traceTimer=window.setInterval(traceStep,850);
  }
  if(traceButton)traceButton.addEventListener('click',()=>traceTimer===null?startTrace():stopTrace());
  function inspect(project,module,selectedButton){
    lanes.querySelectorAll('.architecture-node').forEach(button=>{
      const active=button===selectedButton;
      button.classList.toggle('is-active',active);
      button.setAttribute('aria-pressed',String(active));
    });
    el('inspectorKind').textContent=module[1];
    el('inspectorTitle').textContent=module[2];
    el('inspectorSummary').textContent=module[3];
    el('inspectorDetails').textContent=module[4];
    el('inspectorConnection').textContent=module[5];
    el('sourceCount').textContent=module[6].length+(module[6].length===1?' SOURCE':' SOURCES');
    const list=el('inspectorSources');list.replaceChildren();
    module[6].forEach(path=>{
      const item=document.createElement('li'),a=document.createElement('a');
      a.href=linkFor(project.url,path);a.target='_blank';a.rel='noopener noreferrer';a.textContent=path+' ↗';
      item.append(a);list.append(item);
    });
  }
  function renderProject(key){
    const project=repos[key];if(!project)return;
    stopTrace('Explore the path across layers');
    el('architecturePanel').setAttribute('aria-labelledby','tab-'+key);
    tabs.forEach(tab=>{
      const active=tab.dataset.project===key;
      tab.classList.toggle('is-active',active);tab.setAttribute('aria-selected',String(active));tab.tabIndex=active?0:-1;
    });
    el('projectTitle').textContent=project.title;
    el('projectCategory').textContent=project.category;
    el('projectSummary').textContent=project.summary;
    el('architectureFlow').textContent=project.flow;
    el('architectureNote').textContent=project.note;
    el('projectRepoLink').href=project.url;
    el('architectureStage').setAttribute('aria-label',project.title+' architecture map');
    lanes.replaceChildren();
    let total=0,first=null,firstButton=null;
    project.layers.forEach(layer=>{
      const section=document.createElement('section');section.className='architecture-layer';
      const heading=document.createElement('div');heading.className='architecture-layer-heading';
      const step=document.createElement('span');step.textContent=layer[0];
      const label=document.createElement('b');label.textContent=layer[1];heading.append(step,label);
      const list=document.createElement('ul');list.className='architecture-nodes';
      layer[2].forEach(module=>{
        total+=1;
        const item=document.createElement('li'),button=document.createElement('button');
        button.type='button';button.className='architecture-node';button.setAttribute('aria-pressed','false');
        const kind=document.createElement('small'),name=document.createElement('b'),short=document.createElement('span');
        kind.textContent=module[1];name.textContent=module[2];short.textContent=module[3];
        button.append(kind,name,short);button.addEventListener('click',()=>inspect(project,module,button));
        item.append(button);list.append(item);
        if(!first){first=module;firstButton=button;}
      });
      section.append(heading,list);lanes.append(section);
    });
    el('moduleCount').textContent=total+' modules mapped · select any module to inspect its source files';
    if(first&&firstButton)inspect(project,first,firstButton);
  }
  tabs.forEach(tab=>{
    tab.addEventListener('click',()=>renderProject(tab.dataset.project));
    tab.addEventListener('keydown',event=>{
      const current=tabs.indexOf(tab);let next=current;
      if(event.key==='ArrowRight')next=(current+1)%tabs.length;
      else if(event.key==='ArrowLeft')next=(current-1+tabs.length)%tabs.length;
      else if(event.key==='Home')next=0;
      else if(event.key==='End')next=tabs.length-1;
      else return;
      event.preventDefault();tabs[next].focus();renderProject(tabs[next].dataset.project);
    });
  });
  const compareFilters=Array.from(document.querySelectorAll('[data-compare-filter]'));
  const compareRows=Array.from(document.querySelectorAll('[data-compare-category]'));
  compareFilters.forEach(filter=>filter.addEventListener('click',()=>{const category=filter.dataset.compareFilter;compareFilters.forEach(item=>{const active=item===filter;item.classList.toggle('is-active',active);item.setAttribute('aria-pressed',String(active));});compareRows.forEach(row=>{row.hidden=category!=='all'&&row.dataset.compareCategory!==category;});}));
  renderProject('nexa');
})();