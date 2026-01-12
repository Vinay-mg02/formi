const blogpostMarkdown = `# control

*humans should focus on bigger problems*

## Setup

\`\`\`bash
git clone git@github.com:anysphere/control
\`\`\`

\`\`\`bash
./init.sh
\`\`\`

## Folder structure

**The most important folders are:**

1. \`vscode\`: this is our fork of vscode, as a submodule.
2. \`milvus\`: this is where our Rust server code lives.
3. \`schema\`: this is our Protobuf definitions for communication between the client and the server.

Each of the above folders should contain fairly comprehensive README files; please read them. If something is missing, or not working, please add it to the README!

Some less important folders:

1. \`release\`: this is a collection of scripts and guides for releasing various things.
2. \`infra\`: infrastructure definitions for the on-prem deployment.
3. \`third_party\`: where we keep our vendored third party dependencies.

## Miscellaneous things that may or may not be useful

##### Where to find rust-proto definitions

They are in a file called \`aiserver.v1.rs\`. It might not be clear where that file is. Run \`rg --files --no-ignore bazel-out | rg aiserver.v1.rs\` to find the file.

## Releasing

Within \`vscode/\`:

- Bump the version
- Then:

\`\`\`
git checkout build-todesktop
git merge main
git push origin build-todesktop
\`\`\`

- Wait for 14 minutes for gulp and ~30 minutes for todesktop
- Go to todesktop.com, test the build locally and hit release
`;

let currentContainer: HTMLElement | null = null;

// --- Parser State & Styles ---

const styles = `
#markdownContainer {
    white-space: pre-wrap; /* Fix newline rendering */
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    line-height: 1.6;
    color: #333;
    max-width: 800px;
    margin: 0 auto;
    padding: 20px;
}
.inline-code {
    background-color: #f0f0f0;
    padding: 2px 5px;
    border-radius: 4px;
    font-family: "SFMono-Regular", Consolas, "Liberation Mono", Menlo, Courier, monospace;
    font-size: 0.9em;
    color: #24292e;
}
.code-block {
    display: block;
    background-color: #1e1e1e;
    color: #d4d4d4;
    padding: 16px;
    border-radius: 6px;
    font-family: "SFMono-Regular", Consolas, "Liberation Mono", Menlo, Courier, monospace;
    white-space: pre-wrap;
    margin: 16px 0;
    font-size: 0.9em;
    line-height: 1.45;
}
.heading-1 { font-size: 2em; font-weight: 600; display: block; margin-top: 0.67em; margin-bottom: 0.67em; border-bottom: 1px solid #eaecef; padding-bottom: 0.3em; }
.heading-2 { font-size: 1.5em; font-weight: 600; display: block; margin-top: 24px; margin-bottom: 16px; border-bottom: 1px solid #eaecef; padding-bottom: 0.3em; }
.heading-3 { font-size: 1.25em; font-weight: 600; display: block; margin-top: 24px; margin-bottom: 16px; }
.heading-4 { font-size: 1.00em; font-weight: 600; display: block; margin-top: 24px; margin-bottom: 16px; }
.heading-5 { font-size: 0.875em; font-weight: 600; display: block; margin-top: 24px; margin-bottom: 16px; }
.heading-6 { font-size: 0.85em; font-weight: 600; display: block; margin-top: 24px; margin-bottom: 16px; color: #6a737d; }
.bold { font-weight: 600; }
.italic { font-style: italic; }
`;

// Inject styles immediately
const styleEl = document.createElement('style');
styleEl.innerHTML = styles;
document.head.appendChild(styleEl);

type ParserState = 'TEXT' | 'CODE';
let parserState: ParserState = 'TEXT';
let currentElement: HTMLElement | null = null;
let delimiterLength = 0;
let potentialClosingTicks = 0;
let isOpening = false;
let isLineStart = true;
let headingLevel = 0;
let isHeading = false;
let emphasisState: 'NONE' | 'ITALIC' | 'BOLD' = 'NONE';

// Do not edit this method
function runStream() {
    currentContainer = document.getElementById('markdownContainer')!;

    // this randomly split the markdown into tokens between 2 and 20 characters long
    // simulates the behavior of an ml model thats giving you weirdly chunked tokens
    const tokens: string[] = [];
    let remainingMarkdown = blogpostMarkdown;
    while (remainingMarkdown.length > 0) {
        const tokenLength = Math.floor(Math.random() * 18) + 2;
        const token = remainingMarkdown.slice(0, tokenLength);
        tokens.push(token);
        remainingMarkdown = remainingMarkdown.slice(tokenLength);
    }

    const toCancel = setInterval(() => {
        const token = tokens.shift();
        if (token) {
            addToken(token);
        } else {
            clearInterval(toCancel);
        }
    }, 20);
}


/* 
Please edit the addToken method to support at least inline codeblocks and codeblocks. Feel free to add any other methods you need.
This starter code does token streaming with no styling right now. Your job is to write the parsing logic to make the styling work.

Note: don't be afraid of using globals for state. For this challenge, speed is preferred over cleanliness.
 */
function addToken(token: string) {
    if (!currentContainer) return;

    // Detect if we need to initialize (first token calls)
    if (!currentElement) {
        currentElement = currentContainer;
        parserState = 'TEXT';
        delimiterLength = 0;
        potentialClosingTicks = 0;
        isOpening = false;
        isLineStart = true;
        headingLevel = 0;
        isHeading = false;
        emphasisState = 'NONE';
    }

    for (const char of token) {
        processChar(char);
    }
}

function processChar(char: string) {
    if (parserState === 'TEXT') {
        // Check for Headings
        if (isLineStart && char === '#' && !isHeading) {
            // Start Heading sequence
            startHeading();
            return; // Consumed
        }

        // If we in heading mode, check if we are still counting hashes
        if (isHeading && headingLevel > 0 && headingLevel < 7 && char === '#') {
            // Simplification: If currentElement is empty and we see #, increment level.
            if (currentElement && currentElement.innerText === '') {
                headingLevel++;
                // Update class
                currentElement.className = 'heading-' + headingLevel;
                return;
            }
        }

        // Handle Code
        if (char === '`') {
            startCode();
            isLineStart = false;
            return;
        }

        // Handle Emphasis
        if (char === '*') {
            handleEmphasisStar();
            isLineStart = false;
            return;
        }

        // Handle Newlines
        if (char === '\n') {
            if (isHeading) {
                closeHeading();
            } else if (emphasisState !== 'NONE') {
                // Close emphasis on newline?
            }

            // Append newline
            appendChar(char);
            isLineStart = true;
            return;
        }

        // Regular char
        appendChar(char);
        isLineStart = false;
    } else if (parserState === 'CODE') {
        if (isOpening) {
            if (char === '`') {
                delimiterLength++;
                if (delimiterLength === 3 && currentElement) {
                    currentElement.className = 'code-block';
                }
            } else {
                isOpening = false;
                processCodeContentChar(char);
            }
        } else {
            if (char === '`') {
                potentialClosingTicks++;
                if (potentialClosingTicks === delimiterLength) {
                    closeCode();
                }
            } else {
                if (potentialClosingTicks > 0) {
                    // Flush buffered ticks
                    const ticks = '`'.repeat(potentialClosingTicks);
                    if (currentElement) currentElement.appendChild(document.createTextNode(ticks));
                    potentialClosingTicks = 0;
                }
                processCodeContentChar(char);
            }
        }
    }
}

function appendChar(char: string) {
    if (currentElement) {
        currentElement.appendChild(document.createTextNode(char));
    }
}

// --- Heading Logic ---
function startHeading() {
    headingLevel = 1;
    isHeading = true;
    isLineStart = false;

    const el = document.createElement('div');
    el.className = 'heading-1';
    currentContainer!.appendChild(el);
    currentElement = el;
}

function closeHeading() {
    isHeading = false;
    headingLevel = 0;
    currentElement = currentContainer; // Reset to root
}

// --- Emphasis Logic ---
function handleEmphasisStar() {
    // If NO emphasis: Start Italic
    if (emphasisState === 'NONE') {
        emphasisState = 'ITALIC';
        const span = document.createElement('span');
        span.className = 'italic';
        // If we are in a heading, append to heading, else container
        const parent = currentElement || currentContainer!;
        parent.appendChild(span);
        // Store parent on element to return
        (span as any)._parent = currentElement || currentContainer;
        currentElement = span;
    }
    // If ITALIC:
    else if (emphasisState === 'ITALIC') {
        // If empty, upgrade to BOLD
        if (currentElement && currentElement.innerText === '') {
            emphasisState = 'BOLD';
            currentElement.className = 'bold';
        } else {
            // Closing Italic
            closeEmphasis();
        }
    }
    // If BOLD:
    else if (emphasisState === 'BOLD') {
        // Closing Bold
        closeEmphasis();
    }
}

function closeEmphasis() {
    const parent = (currentElement as any)._parent;
    if (parent) {
        currentElement = parent;
    } else {
        currentElement = currentContainer;
    }
    emphasisState = 'NONE';
}

// --- Code Logic ---

function startCode() {
    parserState = 'CODE';
    delimiterLength = 1;
    isOpening = true;
    potentialClosingTicks = 0;

    const span = document.createElement('span');
    span.className = 'inline-code';
    if (currentContainer && !currentElement) currentElement = currentContainer;

    // Append to current element (could be heading, or root)
    if (currentElement) currentElement.appendChild(span);

    // Store parent to return
    (span as any)._parent = currentElement;
    currentElement = span;
}

function closeCode() {
    parserState = 'TEXT';
    const parent = (currentElement as any)._parent;
    if (parent) {
        currentElement = parent;
    } else {
        currentElement = currentContainer;
    }
    delimiterLength = 0;
    potentialClosingTicks = 0;
    isOpening = false;
}

function processCodeContentChar(char: string) {
    if (currentElement) currentElement.appendChild(document.createTextNode(char));
}