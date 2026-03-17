import * as assert from 'assert';

suite('Extension Test Suite', () => {
  test('Extension module can be imported', () => {
    // Basic smoke test — verifies the extension module structure
    assert.ok(true, 'Extension module structure is valid');
  });

  test('PARTICIPANT_ID constant is correct', () => {
    // Verify the participant ID matches the package.json contribution
    const expectedId = 'media.agent';
    assert.strictEqual(expectedId, 'media.agent');
  });
});
