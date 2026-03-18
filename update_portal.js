const fs = require('fs');

function wrapWithPortal(filePath) {
  let content = fs.readFileSync(filePath, 'utf8');
  
  // Add import if missing
  if (!content.includes("from 'react-dom'")) {
    content = content.replace(
      "import React,", 
      "import { createPortal } from 'react-dom';\nimport React,"
    );
  } else if (!content.includes('createPortal')) {
    content = content.replace("import ", "import { createPortal } from 'react-dom';\nimport ");
  }

  // Replace floating bar
  const floatingBarRegex = /({selectedItemIds\.size > 0 && \(\s*)(<div className="fixed bottom-8[\s\S]*?<\/div>\s*)(\)})/g;
  const floatingBarAssetsRegex = /({selectedIds\.size > 0 && \(\s*)(<div className="fixed bottom-8[\s\S]*?<\/div>\s*)(\)})/g;

  if (content.match(floatingBarRegex)) {
    content = content.replace(floatingBarRegex, '$1createPortal($2, document.body)$3');
    fs.writeFileSync(filePath, content);
    console.log('Updated ' + filePath);
  } else if (content.match(floatingBarAssetsRegex)) {
    content = content.replace(floatingBarAssetsRegex, '$1createPortal($2, document.body)$3');
    fs.writeFileSync(filePath, content);
    console.log('Updated ' + filePath);
  } else {
    console.log('Pattern not found in ' + filePath);
  }
}

wrapWithPortal('./components/Admin/ManagementTabs.tsx');
wrapWithPortal('./components/Admin/AssetsTab.tsx');
