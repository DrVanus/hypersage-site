"""Test the homepage question without sending text or requiring an installed voice."""
import sys
from playwright.sync_api import expect, sync_playwright
from check_hero_carousel import REPO, serve

# Simulate a remote default, a local non-English voice and a late local English voice.
SPEECH = """
const synth = new EventTarget();
window.historyOfSpeech = [];
const choices = [{lang:'en-US', default:true, localService:false}, {lang:'fr-FR', localService:true}];
synth.getVoices = () => choices;
synth.speak = line => { historyOfSpeech.push(line); line.onstart(); };
synth.cancel = () => historyOfSpeech.push('cancel');
Object.defineProperty(window, 'speechSynthesis', {value:synth});
Object.defineProperty(window, 'SpeechSynthesisUtterance', {
 value:class { constructor(text) { this.text = text; } }
});
window.enableVoice = () => {
 choices.push({lang:'en-GB', localService:true});
 synth.dispatchEvent(new Event('voiceschanged'));
};
"""


def check(browser, url, width):
    page = browser.new_page(viewport={'width':width,'height':850}, reduced_motion='reduce')
    page.set_default_timeout(7000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script(SPEECH)
    page.goto(url, wait_until="domcontentloaded")
    loc = page.locator
    hero, play = loc('.spotlight-sample'), loc('#play-toggle')
    tab = loc('[data-group=studyden]')
    page.select_option('#showcase-app', label='StudyDen')
    expect(loc('#showcase-profile .spotlight-name')).to_have_text('Quill')
    expect(hero).to_be_hidden()
    tab.click()
    expect(play).to_be_hidden()
    expect(loc('#transcript')).to_contain_text('Sam')
    expect(loc('.timeline').first).to_be_hidden()
    loc('[data-answer=storage]').click()
    expect(loc('.quiz-feedback')).to_contain_text('Storage kept')
    assert page.evaluate("historyOfSpeech.length === 0")
    page.evaluate("enableVoice()")
    expect(play).to_be_visible()
    expect(hero).to_be_visible()
    play.click()
    expect(hero).to_have_attribute('data-icon', 'stop')
    assert page.evaluate("""() => {
      const [line] = historyOfSpeech;
      return line.lang === 'en-GB' && line.voice.localService &&
       line.text === document.querySelector('#transcript').textContent.slice(1,-1);
    }""")
    assert not loc('#voice-audio').get_attribute('src')
    loc('[data-answer=retrieval]').click()
    expect(loc('.quiz-feedback')).to_contain_text('Exactly')
    assert page.evaluate("historyOfSpeech[1] === 'cancel'")
    hero.click()
    expect(play).to_have_attribute('data-state', 'playing')
    # An old completion cannot overwrite a new request.
    page.evaluate("historyOfSpeech[0].onend({type:'end'})")
    expect(play).to_have_attribute('data-state', 'playing')
    page.select_option('#showcase-app', label='Alder')
    expect(play).to_have_attribute('data-state', 'ready')
    assert page.evaluate("historyOfSpeech[3] === 'cancel'")
    play.click()
    loc('[data-group=nightshelf]').click()
    expect(loc('#voice-quiz')).to_be_hidden()
    expect(loc('#voices .timeline')).to_be_visible()
    assert page.evaluate("historyOfSpeech[5] === 'cancel'")
    tab.click()
    expect(loc('.quiz-feedback')).to_be_empty()
    play.click()
    page.evaluate("window.dispatchEvent(new Event('pagehide'))")
    assert page.evaluate("historyOfSpeech[7] === 'cancel'")
    assert not errors, errors
    page.close()


if __name__ == '__main__':
    server, port = serve(REPO)
    try:
        url = sys.argv[1] if len(sys.argv)>1 else f'http://127.0.0.1:{port}/'
        with sync_playwright() as pw:
            for engine in (pw.webkit, pw.chromium):
                with engine.launch() as browser:
                    for width in (393, 820, 1440):
                        check(browser, url, width)
                        print('PASS', engine.name, width, 'Quill playback, fallback and quiz', flush=True)
    finally:
        server.shutdown()
        server.server_close()
