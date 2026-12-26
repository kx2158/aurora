let NeonStorage = {};

export default class {
    constructor(_VRCXStorage) {
        NeonStorage = _VRCXStorage;
        this.init();
    }

    init() {
        NeonStorage.GetArray = async function (key) {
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
