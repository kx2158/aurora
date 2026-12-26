let VRCXStorage = {};

export default class {
    constructor(_VRCXStorage) {
        VRCXStorage = _VRCXStorage;
        this.init();
    }

    init() {
        VRCXStorage.GetArray = async function (key) {
            try {
                var array = JSON.parse(await this.Get(key));
                if (Array.isArray(array)) {
                    return array;
                }
            } catch (err) {
                console.error(err);
            }
            return [];
        };
    }
}
